import {isAdmin} from './_auth.js';
import {trustedRequest,smallJson} from './_admin-http.js';
import {ensureTranslations,targets} from './_translations.js';
import {schedule,translate} from './_google-translation.js';

const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
export async function onRequest(context){
  const {request,env}=context;
  if(request.method!=='POST'||!trustedRequest(request))return json({error:'허용되지 않는 요청입니다.'},403);
  try{
    const admin=await isAdmin(env,{},request);
    if(!admin.ok||admin.demo||admin.role!=='superadmin')return json({error:'최고관리자로 로그인해 주세요.'},403);
    const data=await smallJson(request,2048);
    const db=env.DB;
    await ensureTranslations(db);
    if(data?.action==='test'){
      // Fixed public sample only. No database post is created or transmitted.
      const results=[];
      for(let i=0;i<targets.length;i+=3){
        results.push(...await Promise.all(targets.slice(i,i+3).map(async lang=>{
          try{return {lang,text:(await translate(['상담 일정 안내','월요일에 상담할 수 있습니다.'],lang))[0]};}
          catch(e){return {lang,error:/^HTTP \d+$/.test(e.message)?e.message:'응답 확인 실패'};}
        })));
      }
      return json({results});
    }
    if(data?.action==='recoverNews'){
      // Limit each run to missing or failed language pairs. Preserve completed
      // translations, hidden choices, active leases and partial translations.
      const {results}=await db.prepare(`INSERT INTO translations (job,kind,source,lang)
        SELECT lower(hex(randomblob(16))),'news',n.id,l.value
        FROM news_posts n CROSS JOIN json_each(?) l
        LEFT JOIN translations t ON t.kind='news' AND t.source=n.id AND t.lang=l.value
        WHERE n.lang='ko' AND n.status='published' AND n.id NOT LIKE 'naver-%'
          AND (t.job IS NULL OR t.state='error')
        ORDER BY n.published_at DESC, n.id, l.key LIMIT 100
        ON CONFLICT(kind,source,lang) DO UPDATE SET state='waiting',due=0,attempts=0
          WHERE translations.state='error'
        RETURNING lang`).bind(JSON.stringify(targets)).all();
      schedule(context,'news');
      return json({queued:results.length});
    }
    if(['hide','retry'].includes(data?.action)){
      const state=data.action==='hide'?'hidden':'waiting';
      const row=await db.prepare('UPDATE translations SET job=lower(hex(randomblob(16))),state=?,attempts=0,due=0,parts=NULL,title=NULL,excerpt=NULL WHERE job=? RETURNING kind,source')
        .bind(state,data.job).first();
      if(!row)return json({error:'글이 변경되었습니다. 새로고침해 주세요.'},409);
      if(state==='waiting')schedule(context,row.kind,row.source);
      return json({ok:true});
    }
    if(data?.action!=='status')return json({error:'잘못된 요청입니다.'},400);
    const offset=Number(data.offset||0);
    if(!Number.isSafeInteger(offset)||offset<0)return json({error:'페이지를 확인해 주세요.'},400);
    const {results}=await db.prepare('SELECT job,kind,source,lang,state,due FROM translations ORDER BY rowid DESC LIMIT 101 OFFSET ?').bind(offset).all();
    const titles=new Map();
    for(const kind of ['blog','news']){
      const ids=[...new Set(results.filter(r=>r.kind===kind).map(r=>r.source))];
      if(!ids.length)continue;
      const table=kind==='news'?'news_posts':'blog';
      const rows=await db.prepare('SELECT id,title FROM '+table+' WHERE id IN ('+ids.map(()=>'?').join(',')+')').bind(...ids).all();
      for(const p of rows.results)titles.set(kind+p.id,p.title);
      schedule(context,kind);
    }
    return json({more:results.length>100,jobs:results.slice(0,100).map(r=>({...r,title:titles.get(r.kind+r.source)}))});
  }catch(e){return json({error:'번역 상태를 처리하지 못했습니다.'},e.status||500);}
}
