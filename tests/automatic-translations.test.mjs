import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {onRequest as blog} from '../functions/api/blog.js';
import {onRequest as news} from '../functions/api/news.js';
import {onRequest as manage} from '../functions/api/translations.js';
import {makeSession} from '../functions/api/_auth.js';
import {drain,translate} from '../functions/api/_google-translation.js';

async function fixture(t){
  const db=new DatabaseSync(':memory:');
  function prepare(q,args=[]){
    const stmt=()=>db.prepare(q);
    return {bind:(...a)=>prepare(q,a),run:()=>stmt().run(...args),first:()=>stmt().get(...args),
      all:()=>({results:stmt().all(...args)})};
  }
  const env={ADMIN_KEY:'test-only',DB:{prepare,batch:async ss=>ss.map(s=>s.run())}};
  const cookie='__Host-glo-admin='+await makeSession(env,'shared-admin');
  const tasks=[],requests=[];
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;db.close();});
  globalThis.fetch=async (url,options)=>{
    assert.equal(url,'https://translate.google.com/translate_a/single');
    assert.equal(options.redirect,'manual');
    const form=new URLSearchParams(options.body),q=form.get('q');
    requests.push([form.get('tl'),q]);
    return Response.json([[[q.split('\n\n').map((_,i)=>'Translated '+i+' & <test>').join('\n\n')]]]);
  };
  async function api(handler,query='',body,method=body?'POST':'GET',auth=!!body){
    const request=new Request('https://example.test/api/test'+query,{method,headers:{'content-type':'application/json',...(auth?{cookie}:{})},body:JSON.stringify(body)});
    const res=await handler({env,request,waitUntil:p=>tasks.push(p)});
    return {status:res.status,...await res.json()};
  }
  async function flush(){while(tasks.length)await Promise.all(tasks.splice(0));}
  return {db,env,api,flush,requests};
}
test('publication from the admin API translates once, preserves images, escapes output and supports hiding',async t=>{
  const {api,flush,requests}=await fixture(t);
  const source={title:'소식',body:'<p><strong>본문</strong><img src="/img/test.webp"></p>',lang:'ko',status:'draft'};
  const {id}=await api(blog,'',source);await flush();assert.equal(requests.length,0);
  await api(blog,'',{...source,id,status:'published'});await flush();
  assert.equal(requests.length,10);assert.ok(requests.every(([,q])=>q==='소식\n\n본문'));
  assert.ok(requests.some(([l])=>l==='zh-CN'));
  const detail=()=>api(blog,'?lang=mn&id='+id);
  assert.equal((await detail()).post.body,'<p><strong>Translated 1 &amp; &lt;test&gt;</strong><img src="/img/test.webp"></p>');
  assert.equal((await api(blog,'?lang=mn')).posts[0].automatic,true);
  await flush();assert.equal(requests.length,10);
  assert.equal((await api(manage,'',{action:'status'},'POST',false)).status,403);
  const status=async()=>(await api(manage,'',{action:'status'})).jobs.find(j=>j.lang==='mn');
  await api(manage,'',{action:'hide',job:(await status()).job});
  assert.equal((await detail()).status,404);
  await api(manage,'',{action:'retry',job:(await status()).job});await flush();
  assert.equal((await detail()).status,200);
  await api(blog,'',{...source,id});await flush();
  assert.equal((await detail()).status,404);assert.equal(await status(),undefined);
});
test('news translations retain rich formatting and pagination and disappear on deletion',async t=>{
  const {api,flush,requests}=await fixture(t);
  const source={title:'공지',lang:'ko',category:'notice',pinned:true,status:'published',
    body:[{type:'rich',ops:[{insert:'공지 내용',attributes:{bold:true,link:'https://example.com/'}},{insert:'\n'}]}]};
  const {id}=await api(news,'',source);
  await api(news,'',{...source,lang:'en',title:'English',pinned:false});await flush();
  assert.equal(requests.length,10);
  const list=await api(news,'?lang=en&limit=1');assert.equal(list.posts[0].id,id);assert.equal(list.hasMore,true);
  const path='?lang=en&id='+id;
  const {post}=await api(news,path);
  assert.deepEqual(post.body[0].ops[0].attributes,source.body[0].ops[0].attributes);
  assert.equal(post.body[0].ops[1].insert,'\n');
  await api(news,'',{id,version:1},'DELETE');assert.equal((await api(news,path)).status,404);
  await flush();
});
test('rate limits defer publication, edits invalidate in-flight replies, and imported posts stay Korean',async t=>{
  const {api,flush,db,env,requests}=await fixture(t);
  await api(blog,'?lang=ko');await flush();
  const insert=db.prepare("INSERT INTO blog(id,title,body,ts,status,lang) VALUES(?,?,?,1,'published','ko')");
  insert.run('naver-77','이전','제외');insert.run('case','제목','본문');
  assert.equal(db.prepare('SELECT count(*) n FROM translations').get().n,10);
  await drain(env.DB,'blog','',async()=>new Response(null,{status:429}));
  assert.equal(db.prepare("SELECT count(*) n FROM translations WHERE state='error' AND due>0").get().n,10);
  await drain(env.DB,'blog');assert.equal(requests.length,0);
  db.exec('UPDATE translations SET due=0');
  let changed=false;
  await drain(env.DB,'blog','',async()=>{
    if(!changed){changed=true;db.exec("UPDATE blog SET title='새 제목' WHERE id='case'");}
    return Response.json([[['Old\n\nResult']]]);
  });
  assert.equal(db.prepare("SELECT count(*) n FROM translations WHERE state='done'").get().n,0);
  await drain(env.DB,'blog');assert.ok(requests.every(([,q])=>q.startsWith('새 제목')));
});

test('Workers requests reject redirects without forwarding public text',async()=>{
  let count=0;
  await assert.rejects(translate(['공지'],'en',async(_,init)=>{
    count++;
    assert.equal(init.redirect,'manual');
    return Response.redirect('https://example.test/other',302);
  }),/HTTP 302/);
  assert.equal(count,1);
});

test('news recovery queues only missing and failed public translations and is idempotent',async t=>{
  const {api,flush,db,requests}=await fixture(t);
  await api(news);await flush();
  const insert=db.prepare("INSERT INTO news_posts(id,title,category,body,lang,status,updated_at) VALUES(?,'위촉','notice','[]',?,?,1)");
  insert.run('old','ko','published');
  db.exec("DELETE FROM translations WHERE source='old'");
  insert.run('new','ko','published');insert.run('draft','ko','draft');
  insert.run('foreign','en','published');insert.run('naver-test','ko','published');
  db.exec("UPDATE translations SET state='error',due=9999999999999 WHERE lang='en'; UPDATE translations SET state='hidden' WHERE lang='zh'");
  const recover={action:'recoverNews'};
  assert.equal((await api(manage,'',recover,'POST',false)).status,403);
  assert.equal((await api(manage,'',recover)).queued,11);
  await flush();
  const result=await api(manage,'',recover);await flush();
  assert.equal(result.queued,0);
  assert.equal(requests.length,19);
  assert.equal(db.prepare("SELECT count(*) n FROM translations WHERE state='done'").get().n,19);
  assert.equal(db.prepare("SELECT state FROM translations WHERE source='new' AND lang='zh'").get().state,'hidden');
  assert.deepEqual((await api(news,'?lang=en')).posts.map(p=>p.id).sort(),['foreign','new','old']);
  assert.equal((await api(news,'?lang=mn')).posts.length,2);
});
