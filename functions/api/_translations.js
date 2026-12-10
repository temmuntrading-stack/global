// Jobs are created by the database in the same transaction as publication.
// Replacing the random job IDs invalidates any in-flight result on edit.
export const targets = ['en','mn','vi','ru','zh','uz','th','km','si','ne'];
const initialized = new WeakMap();
export function ensureTranslations(db, kind = 'base') {
  if (!initialized.has(db)) initialized.set(db,new Map());
  const cache = initialized.get(db);
  if (!cache.has(kind)) cache.set(kind,setup(db,kind).catch(e=>{cache.delete(kind);throw e;}));
  return cache.get(kind);
}
async function setup(db,kind) {
  if (kind === 'base') {
    await db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS translations (
        job TEXT PRIMARY KEY, kind TEXT NOT NULL, source TEXT NOT NULL, lang TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'waiting', due INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
        title TEXT, excerpt TEXT, parts TEXT, UNIQUE(kind,source,lang))`),
      db.prepare("CREATE INDEX IF NOT EXISTS translation_queue ON translations(kind,due) WHERE state IN ('waiting','working','error')"),
      db.prepare('CREATE INDEX IF NOT EXISTS translation_public ON translations(kind,lang,state,source)')
    ]);
    return;
  }
  await ensureTranslations(db);
  const table = kind==='news' ? 'news_posts' : 'blog';
  const clear = "DELETE FROM translations WHERE kind='"+kind+"' AND source=OLD.id;";
  const insert = `INSERT INTO translations(job,kind,source,lang)
    SELECT lower(hex(randomblob(16))),'${kind}',NEW.id,value FROM json_each('${JSON.stringify(targets)}')
    WHERE NEW.lang='ko' AND NEW.status='published' AND NEW.id NOT LIKE 'naver-%';`;
  await db.batch([
    db.prepare(`CREATE TRIGGER IF NOT EXISTS translate_${kind}_new AFTER INSERT ON ${table} BEGIN ${insert} END`),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS translate_${kind}_edit AFTER UPDATE OF title,body,status,lang ON ${table}
      WHEN OLD.title IS NOT NEW.title OR OLD.body IS NOT NEW.body OR OLD.status IS NOT NEW.status OR OLD.lang IS NOT NEW.lang
      BEGIN ${clear} ${insert} END`),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS translate_${kind}_delete AFTER DELETE ON ${table} BEGIN ${clear} END`)
  ]);
}

const escape = s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ','#39':"'"};
// Only text is sent to the translator. Rebuild from the current source, never accept
// markup, image URLs, styling or embed destinations from the translation service.
export function transform(kind,post,values) {
  const texts=[];
  function part(s,html=false) {
    return s.split(/(\r?\n)/).flatMap(line=>{
      const chunks=[];
      while(line.length>3000){
        const space=line.lastIndexOf(' ',3000);
        const end=space>1000?space:3000;
        chunks.push(line.slice(0,end));line=line.slice(end);
      }
      return [...chunks,line];
    }).map(line=>{
      const raw=line.trim();
      if (!/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(raw)) return line;
      const text=html?raw.replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g,(_,k)=>entities[k]):raw;
      const i=texts.push(text)-1;
      if (!values) return line;
      const v=values[i];
      if (typeof v!=='string'||!v.trim()||/[가-힣\u0000]/.test(v)||v.length>text.length*14+300) throw Error('invalid text');
      return line.replace(raw,()=>html?escape(v.trim()):v.trim());
    }).join('');
  }
  const title=part(post.title);
  let body;
  if (kind==='news') {
    body=JSON.parse(post.body);
    for (const b of body) {
      if (b.type==='text') b.text=part(b.text);
      if (b.alt) b.alt=part(b.alt);
      for (const op of b.ops||[]) {
        if (typeof op.insert==='string') op.insert=part(op.insert);
        if (op.attributes?.alt) op.attributes.alt=part(op.attributes.alt);
      }
    }
  } else {
    body=post.body.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/gi,s=>s.startsWith('<')?s:part(s,true));
  }
  if (values && values.length!==texts.length) throw Error('wrong count');
  return {texts,title,body};
}

export async function autoCase(db,post,lang) {
  if (post.lang!=='ko'||post.status!=='published') return null;
  const row=await db.prepare("SELECT parts FROM translations WHERE kind='blog' AND source=? AND lang=? AND state='done'").bind(post.id,lang).first();
  if (!row) return null;
  const {title,body}=transform('blog',post,JSON.parse(row.parts));
  return {...post,title,body,lang,translatedFrom:'ko',automatic:true};
}
export async function autoCases(db,lang,limit) {
  const {results}=await db.prepare(`SELECT b.id,b.ts,b.image,b.cat,b.status,t.title,t.excerpt,t.lang
    FROM translations t JOIN blog b ON b.id=t.source WHERE t.kind='blog' AND t.lang=? AND t.state='done'
    AND b.lang='ko' AND b.status='published' ORDER BY b.ts DESC LIMIT ?`).bind(lang,limit).all();
  return results.map(p=>({...p,translatedFrom:'ko',automatic:true}));
}
