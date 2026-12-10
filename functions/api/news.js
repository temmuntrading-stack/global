import { isAdmin } from './_auth.js';
import { smallJson } from './_admin-http.js';
import { cleanNewsOps } from '../../js/news-rich.mjs';
import {ensureTranslations,transform} from './_translations.js';
import {schedule} from './_google-translation.js';

const languages = new Set(['ko','en','vi','ru','zh','uz','th','km','si','ne','mn']);
const categories = new Set(['notice','office','event','press']);
const mediaPath = /^\/img\/media\/[a-z0-9]+\.webp$/;
const summary = 'id,lang,category,title,cover,cover_scale,pinned,published_at';
const ready = new WeakMap();

function ensureNews(db) {
  if (!ready.has(db)) {
    ready.set(db, db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS news_posts (
  id TEXT PRIMARY KEY,
  lang TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  cover TEXT NOT NULL DEFAULT '',
  cover_scale INTEGER NOT NULL DEFAULT 100,
  body TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL CHECK (status IN ('draft','published')),
  pinned INTEGER NOT NULL DEFAULT 0,
  published_at INTEGER,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
)`),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_news_public ON news_posts (lang, status, pinned DESC, published_at DESC, id DESC)')
    ]).then(async () => {
      const columns = await db.prepare('PRAGMA table_info(news_posts)').all();
      if (!columns.results.some(column => column.name === 'cover_scale')) {
        try { await db.prepare('ALTER TABLE news_posts ADD COLUMN cover_scale INTEGER NOT NULL DEFAULT 100').run(); }
        catch (error) {
          // Another request may already have upgraded this database.
          if (!/duplicate column name.*cover_scale/i.test(error.message)) throw error;
        }
      }
    }).catch(error => { ready.delete(db); throw error; }));
  }
  return ready.get(db);
}
function json(data, status = 200) {
  return Response.json(data, {status, headers: {'cache-control':'no-store'}});
}
function fail(message, status = 400) {
  throw Object.assign(new Error(message), {status});
}
function imagePercent(value, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) fail('사진 크기를 확인해 주세요.');
  return value;
}
function cleanPost(data) {
  if (!languages.has(data.lang) || !categories.has(data.category)) fail('언어와 분류를 선택해 주세요.');
  if (!['draft','published'].includes(data.status) || typeof data.pinned !== 'boolean') fail('공개 설정을 확인해 주세요.');
  const title = typeof data.title === 'string' ? data.title.trim() : '';
  if (!title || title.length > 200) fail('제목을 200자 이내로 입력해 주세요.');
  const cover = data.cover ?? '';
  if (typeof cover !== 'string' || (cover && !mediaPath.test(cover))) fail('대표 사진을 다시 업로드해 주세요.');
  const coverScale = imagePercent(data.cover_scale ?? 100,50,200);
  if (!Array.isArray(data.body) || data.body.length > 150) fail('본문은 최대 150개 단락으로 작성해 주세요.');
  const body = [];
  for (const block of data.body) {
    if (block?.type === 'text' && typeof block.text === 'string') {
      if (block.text.trim()) body.push({type:'text', text:block.text.trim()});
    } else if (block?.type === 'image' && typeof block.src === 'string' && mediaPath.test(block.src) && typeof block.alt === 'string' && block.alt.length <= 250) {
      const photo = {type:'image', src:block.src, alt:block.alt.trim()};
      if (block.width !== undefined) photo.width = imagePercent(block.width,25,100);
      body.push(photo);
    } else if (block?.type === 'rich') {
      const ops = cleanNewsOps(block.ops);
      if (ops.some(({insert}) => typeof insert !== 'string' || insert.trim())) body.push({type:'rich',ops});
    } else fail('본문의 글 또는 사진을 확인해 주세요.');
  }
  if (data.status === 'published' && !body.length) fail('공개할 소식의 본문을 입력해 주세요.');
  return [data.lang, data.category, title, cover, coverScale, JSON.stringify(body), data.status, Number(data.pinned)];
}
async function readNews(db, params, manage) {
  const lang = params.get('lang') || 'ko';
  if (!manage && !languages.has(lang)) fail('지원하지 않는 언어입니다.');
  const id = params.get('id');
  const visibility = manage ? '' : " AND status='published' AND lang=?";
  const args = manage ? [] : [lang];
  const fields = summary + (manage ? ',status,version,updated_at' : '');
  if (id !== null) {
    const post = await db.prepare('SELECT '+fields+',body FROM news_posts WHERE id=?'+visibility).bind(id, ...args).first();
    if (!post && !manage && lang!=='ko') {
      const source=await db.prepare("SELECT "+summary+",body FROM news_posts WHERE id=? AND lang='ko' AND status='published'").bind(id).first();
      const row=source && await db.prepare("SELECT parts FROM translations WHERE kind='news' AND source=? AND lang=? AND state='done'").bind(id,lang).first();
      if (row) {
        const {title,body}=transform('news',source,JSON.parse(row.parts));
        return json({post:{...source,title,body,lang,automatic:true}});
      }
    }
    if (!post) fail('소식을 찾을 수 없습니다.', 404);
    return json({post:{...post, body:JSON.parse(post.body)}});
  }
  const limit = Number(params.get('limit') ?? 12);
  const offset = Number(params.get('offset') ?? 0);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50 || !Number.isSafeInteger(offset) || offset < 0) fail('올바르지 않은 페이지입니다.');
  const order = manage ? 'updated_at DESC,id DESC' : 'pinned DESC,published_at DESC,id DESC';
  if (!manage && lang!=='ko') {
    const {results}=await db.prepare(`SELECT ${summary} FROM news_posts WHERE lang=? AND status='published'
      UNION ALL SELECT n.id,t.lang,n.category,t.title,n.cover,n.cover_scale,n.pinned,n.published_at
      FROM translations t JOIN news_posts n ON n.id=t.source
      WHERE t.kind='news' AND t.lang=? AND t.state='done' AND n.lang='ko' AND n.status='published'
      ORDER BY ${order} LIMIT ? OFFSET ?`).bind(lang,lang,limit+1,offset).all();
    return json({posts:results.slice(0,limit),hasMore:results.length>limit});
  }
  const {results} = await db.prepare('SELECT '+fields+' FROM news_posts WHERE 1=1'+visibility+' ORDER BY '+order+' LIMIT ? OFFSET ?').bind(...args, limit+1, offset).all();
  return json({posts:results.slice(0,limit), hasMore:results.length > limit});
}
export async function onRequest(context) {
  const {request,env}=context;
  const {method} = request;
  const params = new URL(request.url).searchParams;
  const manage = params.get('manage') === '1';
  if (!['GET','POST','PUT','DELETE'].includes(method)) return json({error:'지원하지 않는 요청입니다.'},405);
  if (!env.DB) return json({error:'소식 저장소에 연결할 수 없습니다.'},503);
  try {
    if ((manage || method !== 'GET') && !(await isAdmin(env, {}, request)).ok) fail('관리자 로그인이 필요합니다.',403);
    await ensureNews(env.DB);
    await ensureTranslations(env.DB,'news');
    if (method === 'GET') {
      schedule(context,'news');
      return await readNews(env.DB, params, manage);
    }
    const data = await smallJson(request,256 * 1024);
    if (!data || typeof data !== 'object') fail('입력값을 확인해 주세요.');
    const now = Date.now();
    if (method === 'POST') {
      const values = cleanPost(data);
      const id = crypto.randomUUID();
      await env.DB.prepare('INSERT INTO news_posts (id,lang,category,title,cover,cover_scale,body,status,pinned,published_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .bind(id,...values,data.status === 'published' ? now : null,now).run();
      if (data.status==='published' && data.lang==='ko') schedule(context,'news',id);
      return json({id,version:1},201);
    }
    if (typeof data.id !== 'string' || !Number.isSafeInteger(data.version) || data.version < 1) fail('수정할 글을 다시 열어 주세요.');
    let changed;
    if (method === 'DELETE') {
      changed = await env.DB.prepare('DELETE FROM news_posts WHERE id=? AND version=? RETURNING id').bind(data.id,data.version).first();
    } else {
      const values = cleanPost(data);
      changed = await env.DB.prepare(`UPDATE news_posts SET lang=?, category=?, title=?, cover=?, cover_scale=?, body=?, status=?, pinned=?,
        published_at=CASE WHEN ?='published' THEN COALESCE(published_at,?) ELSE NULL END, updated_at=?,version=version+1
        WHERE id=? AND version=? RETURNING id,version`).bind(...values,data.status,now,now,data.id,data.version).first();
    }
    if (!changed) fail('다른 관리자가 변경한 글입니다. 목록에서 최신 글을 확인해 주세요.',409);
    if (method==='PUT' && data.status==='published' && data.lang==='ko') schedule(context,'news',data.id);
    return json(changed);
  } catch (error) {
    return json({error:error.status ? error.message : '소식을 처리하지 못했습니다. 다시 시도해 주세요.'}, error.status || 500);
  }
}
