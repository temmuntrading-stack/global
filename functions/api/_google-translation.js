import {targets,transform} from './_translations.js';

const endpoint='https://translate.google.com/translate_a/single';
const pending="state IN ('waiting','working','error')";
const limit=3200;

// Keep the URL fixed. No cookies, client credentials, images or request headers
// from the visitor are forwarded. Never turn this into a public translation proxy.
export async function translate(lines,lang,send=fetch) {
  if (!targets.includes(lang)) throw Error('language');
  const q=lines.join('\n\n');
  const body=new URLSearchParams({client:'gtx',sl:'ko',tl:lang==='zh'?'zh-CN':lang,dt:'t',q});
  // Workers supports manual/follow only. Treat every 3xx as a failure so
  // the translated text is never forwarded to a redirect destination.
  const response=await send(endpoint,{method:'POST',body:body.toString(),redirect:'manual',
    headers:{'content-type':'application/x-www-form-urlencoded; charset=UTF-8'},signal:AbortSignal.timeout(8500)});
  if (!response.ok) throw Error('HTTP '+response.status);
  const data=await response.json();
  if (!Array.isArray(data?.[0])) throw Error('format');
  const text=data[0].map(pair=>typeof pair?.[0]==='string'?pair[0]:'').join('');
  const parts=text.trim().split(/\r?\n\s*\r?\n/).map(s=>s.trim());
  if (parts.length!==lines.length || parts.some((s,i)=>!s||/[가-힣�\u0000]/.test(s)||s.length>lines[i].length*14+300)) throw Error('format');
  return parts;
}

// Persist a prefix for long articles, so a later request can resume without
// resending successful batches. Only completed rows are visible to readers.
async function fill(texts,values,lang,budget,send) {
  let max=limit;
  while(values.length<texts.length && budget.take()){
    const batch=[];
    let length=0;
    for(let i=values.length;i<texts.length;i++){
      const size=texts[i].length+2;
      if(batch.length && length+size>max)break;
      batch.push(texts[i]);length+=size;
    }
    try {
      values.push(...await translate(batch,lang,send));
    } catch(e) {
      if(e.message==='format' && batch.length>1){max=Math.max(1,Math.floor(length/2));continue;}
      throw e;
    }
  }
}

export async function drain(db,kind,source='',send=fetch) {
  const now=Date.now(),deadline=now+17500;
  const filter="kind=? AND "+pending+" AND due<=?"+(source?' AND source=?':'');
  const args=source?[kind,now,source]:[kind,now];
  if(!await db.prepare('SELECT 1 AS found FROM translations WHERE '+filter+' LIMIT 1').bind(...args).first())return;
  const {results:jobs}=await db.prepare('UPDATE translations SET state=\'working\',due=? WHERE job IN (SELECT job FROM translations WHERE '+filter+' ORDER BY due,rowid LIMIT 10) RETURNING job,source,lang,parts,attempts,due')
    .bind(now+45000,...args).all();
  let remaining=19;
  const budget={take:()=>Date.now()<deadline && remaining-- > 0};
  const table=kind==='news'?'news_posts':'blog';
  const sources=new Map();
  async function lane(){
    while(jobs.length){
      const j=jobs.shift(),values=JSON.parse(j.parts||'[]');
      let state='waiting',due=0,attempts=j.attempts,title=null,excerpt=null;
      try {
        if(!sources.has(j.source))sources.set(j.source,Promise.resolve(db.prepare("SELECT title,body FROM "+table+" WHERE id=? AND status='published' AND lang='ko' AND id NOT LIKE 'naver-%' AND EXISTS(SELECT 1 FROM translations WHERE job=?)").bind(j.source,j.job).first()).then(post=>post&&{...post,texts:transform(kind,post).texts}));
        const post=await sources.get(j.source);
        if(!post)continue;
        const {texts}=post;
        await fill(texts,values,j.lang,budget,send);
        if(values.length===texts.length){
          const result=transform(kind,post,values);
          title=result.title;
          if(kind==='blog')excerpt=Array.from(result.body.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()).slice(0,110).join('');
          state='done';
        } else due=Date.now();
      } catch {
        state='error';attempts++;
        due=Date.now()+Math.min(21600000,60000*2**Math.min(attempts-1,9));
      }
      await db.prepare("UPDATE translations SET state=?,due=?,attempts=?,title=?,excerpt=?,parts=? WHERE job=? AND state='working' AND due=?")
        .bind(state,due,attempts,title,excerpt,JSON.stringify(values),j.job,j.due).run();
    }
  }
  await Promise.all([lane(),lane(),lane()]);
}
export function schedule(context,kind,id=''){
  if(typeof context.waitUntil==='function'){
    context.waitUntil(drain(context.env.DB,kind,id).catch(()=>console.warn('Translation queue will retry on next request')));
  }
}
