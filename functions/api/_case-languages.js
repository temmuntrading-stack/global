import { editions } from './_case-editions.js';

const sourceIds = Object.keys(editions);
const languages = new Set(['en','vi','ru','zh','uz','th','km','si','ne','mn']);

function escapeText(value) {
  return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// A translation belongs to a specific published text. Never attach an old
// outcome to an edited case, or return a translation of a withdrawn case.
export async function translatedCase(post, lang, detail = false) {
  if (!languages.has(lang) || (post.lang || 'ko') !== 'ko' || (post.status && post.status !== 'published')) return null;
  const edition = editions[post.id];
  const lines = edition?.texts?.[lang];
  if (!lines) return null;
  const source = new TextEncoder().encode(JSON.stringify([post.title,post.body]));
  const digest = await crypto.subtle.digest('SHA-256',source);
  const hash = Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,'0')).join('');
  if (hash !== edition.hash) return null;

  const [title,...paragraphs] = lines;
  const result = {id:post.id,ts:post.ts,image:post.image || '',cat:post.cat,status:'published',lang,translatedFrom:'ko',title};
  if (!detail) {
    const text = paragraphs.filter(line => line !== '@' && line !== 'TEL').join(' ');
    result.excerpt = Array.from(text).slice(0,110).join('');
    return result;
  }
  const photos = post.body.match(/<img\b[^>]*>/gi) || [];
  result.body = paragraphs.map(line => {
    if (line === '@') return '<p>' + photos.shift() + '</p>';
    if (line === 'TEL') return '<p><a href="tel:0222772442">02-2277-2442</a></p>';
    return '<p>' + escapeText(line) + '</p>';
  }).join('');
  return result;
}

export async function translatedList(db,lang) {
  if (!languages.has(lang) || !sourceIds.length) return [];
  const placeholders = sourceIds.map(() => '?').join(',');
  const {results} = await db.prepare(`SELECT id,title,body,cat,ts,image,status,lang FROM blog
    WHERE id IN (${placeholders}) AND (lang='ko' OR lang IS NULL OR lang='')
    AND (status='published' OR status IS NULL)`).bind(...sourceIds).all();
  const posts = await Promise.all(results.map(post => translatedCase(post,lang)));
  return posts.filter(Boolean);
}
