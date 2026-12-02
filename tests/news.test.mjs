import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {onRequest} from '../functions/api/news.js';
import {makeSession} from '../functions/api/_auth.js';
import {newsEditorOps} from '../js/news-rich.mjs';

async function fixture(sqlite = new DatabaseSync(':memory:')) {
  function statement(sql, args = []) {
    const query = () => sqlite.prepare(sql);
    return {
      bind: (...values) => statement(sql, values),
      run: () => query().run(...args),
      first: () => query().get(...args) || null,
      all: () => ({results:query().all(...args)})
    };
  }
  const env = {DB:{prepare:statement, batch:async statements => statements.map(s => s.run())},ADMIN_KEY:'local-fixture'};
  const token = await makeSession(env,'shared-admin');
  async function api(method, path, body, admin = false) {
    const headers = {'content-type':'application/json'};
    if (admin) headers.cookie = '__Host-glo-admin=' + token;
    const request = new Request('https://example.test/api/news' + path,{method,headers,body:JSON.stringify(body)});
    const response = await onRequest({request,env});
    return {status:response.status,...await response.json()};
  }
  return api;
}
const sample = {lang:'ko',category:'notice',title:'상담 일정',status:'draft',pinned:false,cover:'',
  body:[{type:'text',text:'안내입니다.'},{type:'image',src:'/img/media/a123.webp',alt:'행사 사진'}]};

test('legacy news can be edited with the shared editor and published with rich formatting',async () => {
  const api = await fixture();
  const original = {...sample,body:[sample.body[0],{...sample.body[1],width:65}]};
  const {id,version} = await api('POST','',original,true);
  const {post} = await api('GET','?manage=1&id='+id,undefined,true);
  const ops = newsEditorOps(post.body);
  assert.equal(ops[1].attributes.width,'65%');
  assert.equal(ops[1].attributes.alt,'행사 사진');
  ops.push({insert:'행사 안내',attributes:{bold:true,link:'https://example.com/'}},
    {insert:'\n',attributes:{list:'ordered',align:'center'}},
    {insert:{video:'https://www.youtube.com/embed/abc123'}});
  const body = [{type:'rich',ops}];
  assert.equal((await api('PUT','',{...original,id,version,body,status:'published'},true)).status,200);
  assert.deepEqual((await api('GET','?id='+id)).post.body,body);
});

test('news rich content validates destinations, uploaded images, and publication of empty documents',async () => {
  const api = await fixture();
  for (const op of [{insert:'\n',attributes:{header:1}},{insert:{video:'https://example.org/'}},
    {insert:{image:'https://example.org/photo.webp'}},{insert:'링크',attributes:{link:'about:blank'}}]) {
    assert.equal((await api('POST','',{...sample,status:'published',body:[{type:'rich',ops:[op]}]},true)).status,400);
  }
});

test('news draft, publication, correction, withdrawal and deletion preserve privacy and the latest revision',async () => {
  const api = await fixture();
  assert.equal((await api('GET','?manage=1')).status,403);
  assert.equal((await api('POST','',sample)).status,403);
  const {id,version,status} = await api('POST','',sample,true);
  assert.equal(status,201);
  const detail = '?id=' + id;
  assert.equal((await api('GET',detail)).status,404);
  assert.equal((await api('GET','?manage=1',undefined,true)).posts[0].status,'draft');
  const change = {...sample,id,version,status:'published'};
  assert.equal((await api('PUT','',change)).status,403);
  assert.equal((await api('PUT','',change,true)).version,2);
  const published = (await api('GET',detail)).post;
  assert.deepEqual(published.body,sample.body);
  assert.equal((await api('GET',detail+'&lang=en')).status,404);
  assert.equal((await api('PUT','',change,true)).status,409);
  assert.equal((await api('PUT','',{...change,version:2,title:'변경된 일정'},true)).version,3);
  assert.equal((await api('GET',detail)).post.published_at,published.published_at);
  assert.equal((await api('PUT','',{...change,version:3,status:'draft'},true)).version,4);
  assert.equal((await api('GET',detail)).status,404);
  assert.equal((await api('DELETE','',{id,version:4})).status,403);
  assert.equal((await api('DELETE','',{id,version:3},true)).status,409);
  assert.equal((await api('DELETE','',{id,version:4},true)).status,200);
  assert.deepEqual((await api('GET','?manage=1',undefined,true)).posts,[]);
});
test('news lists select the post language, prioritize pins, paginate and omit full article bodies',async () => {
  const api = await fixture();
  for (const [title,pinned,lang] of [['중요',true,'ko'],['일반',false,'ko'],['행사',false,'ko'],['News',false,'en']]) {
    assert.equal((await api('POST','',{...sample,status:'published',title,pinned,lang},true)).status,201);
  }
  const first = await api('GET','?limit=2');
  assert.equal(first.posts[0].title,'중요');
  assert.equal(first.posts.length,2);
  assert.equal(first.hasMore,true);
  assert.ok(first.posts.every(p => !('body' in p)));
  const last = await api('GET','?limit=2&offset=2');
  assert.equal(last.hasMore,false);
  assert.equal(new Set([...first.posts,...last.posts].map(p => p.id)).size,3);
  assert.deepEqual((await api('GET','?lang=en')).posts.map(p => p.title),['News']);
  assert.deepEqual((await api('GET','?lang=mn')).posts,[]);
});
test('drafts can be unfinished and published news accepts uploaded images and meaningful content only',async () => {
  const api = await fixture();
  assert.equal((await api('POST','',{...sample,body:[]},true)).status,201);
  for (const patch of [{status:'published',body:[]},{lang:'xx'},{category:'unknown'},{cover:'unrecognized'},
    {body:[{type:'image',src:'missing',alt:''}]}]) {
    assert.equal((await api('POST','',{...sample,...patch},true)).status,400);
  }
});
test('existing news keeps its original images and resized covers and individual body photos survive editing',async () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  sqlite.exec('ALTER TABLE news_posts DROP COLUMN cover_scale');
  sqlite.prepare("INSERT INTO news_posts(id,lang,category,title,cover,body,status,updated_at,published_at) VALUES('legacy','ko','office','소식',?,?,'published',1,1)")
    .run('/img/media/old.webp',JSON.stringify(sample.body));
  const api = await fixture(sqlite);
  const legacy = (await api('GET','?id=legacy')).post;
  assert.equal(legacy.cover_scale,100);
  assert.deepEqual(legacy.body,sample.body);
  const body = [{...sample.body[1],width:25},{...sample.body[1],width:100}];
  const post = {...sample,cover:legacy.cover,cover_scale:150,status:'published',body};
  const {id,version} = await api('POST','',post,true);
  assert.equal((await api('GET','?limit=1')).posts[0].cover_scale,150);
  assert.deepEqual((await api('GET','?manage=1&id='+id,undefined,true)).post.body,body);
  assert.equal((await api('PUT','',{...post,id,version,cover_scale:50},true)).status,200);
  assert.equal((await api('GET','?id='+id)).post.cover_scale,50);
  for (const scale of [49,201,'100',80.5]) assert.equal((await api('POST','',{...post,cover_scale:scale},true)).status,400);
  for (const width of [0,101,'75']) assert.equal((await api('POST','',{...post,body:[{...body[0],width}]},true)).status,400);
});
