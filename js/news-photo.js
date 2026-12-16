// Thumbnails always show the original. Zoom is an article-only setting.
window.createNewsCover = function (src, percent, shape, alt = '') {
  const frame = document.createElement('span');
  frame.className = 'news-cover-frame news-cover-' + shape;
  if (shape === 'detail') frame.style.setProperty('--news-cover-zoom',(percent ?? 100) / 100);
  const img = document.createElement('img');
  img.className = 'news-cover-img';
  img.alt = alt;
  img.loading = 'lazy';
  frame.append(img);
  img.src = src;
  return frame;
};
