// News stores Quill insert operations, never editor HTML.
const layouts = ['center','full','left','right','half'];
const media = /^\/img\/media\/[a-z0-9]+\.webp$/;
const colors = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;
function invalid(message) {
  throw Object.assign(new Error(message), {status:400});
}
function destination(value, video = false) {
  try {
    const url = new URL(value);
    if (video) {
      if (url.protocol === 'https:' && (
        (['www.youtube.com','www.youtube-nocookie.com'].includes(url.hostname) && /^\/embed\/[\w-]+$/.test(url.pathname)) ||
        (url.hostname === 'player.vimeo.com' && /^\/video\/\d+$/.test(url.pathname))
      ) && !url.username && !url.password && !url.port) return url.href;
    } else if (['https:','http:','mailto:','tel:'].includes(url.protocol)) return url.href;
  } catch {}
  invalid(video ? 'YouTube 또는 Vimeo 동영상 링크를 입력해 주세요.' : '본문 링크의 주소를 확인해 주세요.');
}
export function cleanNewsOps(ops) {
  if (!Array.isArray(ops)) invalid('본문을 확인해 주세요.');
  return ops.map(op => {
    const attrs = op?.attributes || {};
    const keep = {};
    let insert = op?.insert;
    if (typeof insert === 'string') {
      for (const key of ['bold','italic','underline','strike','blockquote']) if (attrs[key] === true) keep[key] = true;
      for (const key of ['color','background']) {
        if (typeof attrs[key] === 'string' && colors.test(attrs[key])) keep[key] = attrs[key];
      }
      if ([1,2,3].includes(attrs.header)) keep.header = attrs.header;
      if (['ordered','bullet'].includes(attrs.list)) keep.list = attrs.list;
      if (attrs.link) keep.link = destination(attrs.link);
    } else if (insert?.image) {
      const photo = insert.image;
      const src = typeof photo === 'string' ? photo : photo.src;
      if (typeof src !== 'string' || !media.test(src)) invalid('본문 사진은 이미지 버튼으로 업로드해 주세요.');
      insert = {image:{src,layout:layouts.includes(photo.layout) ? photo.layout : 'center'}};
      if (attrs.alt != null) {
        if (typeof attrs.alt !== 'string' || attrs.alt.length > 250) invalid('사진 설명은 250자 이내로 입력해 주세요.');
        if (attrs.alt) keep.alt = attrs.alt;
      }
      if (attrs.width != null) {
        if (typeof attrs.width !== 'string' || !/^(?:2[5-9]|[3-9]\d|100)%$/.test(attrs.width)) invalid('본문 사진 너비는 25~100%로 지정해 주세요.');
        keep.width = attrs.width;
      }
      if (attrs.link) keep.link = destination(attrs.link);
    } else if (typeof insert?.video === 'string') {
      insert = {video:destination(insert.video,true)};
    } else invalid('지원하지 않는 본문 형식입니다.');
    if (['center','right','justify'].includes(attrs.align)) keep.align = attrs.align;
    return Object.keys(keep).length ? {insert,attributes:keep} : {insert};
  });
}

export function newsEditorOps(body) {
  const ops = [];
  for (const block of body || []) {
    if (block.type === 'rich') ops.push(...block.ops);
    if (block.type === 'text') ops.push({insert:block.text + '\n'});
    if (block.type === 'image') {
      const attributes = {};
      if (block.alt) attributes.alt = block.alt;
      if (block.width) attributes.width = block.width + '%';
      ops.push({insert:{image:{src:block.src,layout:'center'}},attributes}, {insert:'\n'});
    }
  }
  return ops;
}

// Render the same formats without loading the authoring library on the public site.
export function renderNewsRich(ops) {
  const body = document.createElement('div');
  body.className = 'news-rich';
  let line = document.createDocumentFragment();
  let list;
  function finish(attrs) {
    const tag = attrs.list ? 'li' : attrs.header ? 'h' + attrs.header : attrs.blockquote ? 'blockquote' : 'p';
    const block = document.createElement(tag);
    if (!line.firstChild) line.append(document.createElement('br'));
    block.append(line);
    if (attrs.align) block.style.textAlign = attrs.align;
    if (attrs.list) {
      const listTag = attrs.list === 'ordered' ? 'ol' : 'ul';
      if (list?.localName !== listTag) { list = document.createElement(listTag); body.append(list); }
      list.append(block);
    } else { list = null; body.append(block); }
    line = document.createDocumentFragment();
  }
  function inline(node, attrs) {
    for (const [key,tag] of [['bold','strong'],['italic','em'],['underline','u'],['strike','s']]) {
      if (attrs[key]) { const wrap = document.createElement(tag); wrap.append(node); node = wrap; }
    }
    if (attrs.color || attrs.background) {
      const span = document.createElement('span');
      if (attrs.color) span.style.color = attrs.color;
      if (attrs.background) span.style.backgroundColor = attrs.background;
      span.append(node); node = span;
    }
    if (attrs.link) {
      const anchor = document.createElement('a');
      anchor.href = attrs.link; anchor.rel = 'noopener noreferrer'; anchor.target = '_blank';
      anchor.append(node); node = anchor;
    }
    line.append(node);
  }
  for (const {insert,attributes:attrs = {}} of cleanNewsOps(ops)) {
    if (typeof insert === 'string') {
      insert.split('\n').forEach((part,index) => {
        if (index) finish(attrs);
        if (part) inline(document.createTextNode(part),attrs);
      });
    } else if (insert.image) {
      const img = document.createElement('img');
      img.src = insert.image.src; img.alt = attrs.alt || ''; img.loading = 'lazy';
      const frame = document.createElement('span');
      frame.className = 'news-inline-photo photo-' + insert.image.layout;
      if (attrs.width) frame.style.width = attrs.width;
      frame.append(img);
      if (attrs.alt) { const caption = document.createElement('small'); caption.textContent = attrs.alt; frame.append(caption); }
      inline(frame,attrs);
    } else {
      if (line.firstChild) finish({});
      const video = document.createElement('iframe');
      video.src = insert.video; video.title = new URL(insert.video).hostname; video.loading = 'lazy';
      video.allowFullscreen = true; video.referrerPolicy = 'strict-origin-when-cross-origin';
      if (attrs.align) video.className = 'align-' + attrs.align;
      body.append(video); list = null;
    }
  }
  if (line.firstChild) finish({});
  return body;
}
