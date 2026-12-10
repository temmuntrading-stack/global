import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { editions } from '../functions/api/_case-editions.js';
import { translatedCase } from '../functions/api/_case-languages.js';

test('all published case editions cover the ten languages and retain image slots', () => {
  const languages = 'en km mn ne ru si th uz vi zh'.split(' ');
  assert.ok(Object.keys(editions).length >= 19);
  for (const {hash,texts} of Object.values(editions)) {
    assert.match(hash,/^[a-f0-9]{64}$/);
    assert.deepEqual(Object.keys(texts).sort(),languages);
    const slots = lines => lines.filter(line => line === '@' || line === 'TEL');
    for (const lines of Object.values(texts)) {
      assert.ok(lines[0] && lines.length > 2);
      assert.doesNotMatch(lines.join(' '),/[가-힣�]/);
      assert.deepEqual(slots(lines),slots(texts.en));
    }
  }
});

test('only the matching published Korean revision gets an excerpt and illustrated detail', async t => {
  const post = {id:'fixture',title:'원문',body:'<img src="/a.webp"><img src="/b.webp">',lang:'ko',status:'published'};
  const hash = createHash('sha256').update(JSON.stringify([post.title,post.body])).digest('hex');
  editions.fixture = {hash,texts:{en:['Title','@','A & <B>','@','TEL']}};
  t.after(() => { delete editions.fixture; });
  const list = await translatedCase(post,'en');
  assert.equal(list.excerpt,'A & <B>');
  assert.equal(list.body,undefined);
  const detail = await translatedCase(post,'en',true);
  assert.equal(detail.translatedFrom,'ko');
  assert.match(detail.body,/a\.webp.*A &amp; &lt;B&gt;.*b\.webp.*tel:0222772442/);
  for (const change of [{status:'draft'},{lang:'vi'},{title:'수정'},{body:''},{id:'naver'}]) {
    assert.equal(await translatedCase({...post,...change},'en',true),null);
  }
  assert.equal(await translatedCase(post,'ko'),null);
  assert.equal(await translatedCase(post,'mn'),null);
});
