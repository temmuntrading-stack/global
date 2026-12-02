// The editor and public pages use the same centered crop at each zoom level.
window.createNewsCover = function (src, percent, shape, alt = '') {
  const frame = document.createElement('span');
  frame.className = 'news-cover-frame news-cover-' + shape;
  if (shape !== 'detail') frame.dataset.aspect = shape === 'story' ? 0.87 : 16 / 9;
  frame.style.setProperty('--news-cover-zoom',(percent ?? 100) / 100);
  const img = document.createElement('img');
  img.className = 'news-cover-img';
  img.alt = alt;
  img.loading = 'lazy';
  frame.append(img);
  img.src = src;
  return frame;
};

// Capture image loads on looped copies of the home cards as well as on originals.
document.addEventListener('load',event => {
  const img = event.target;
  if (!img.classList?.contains('news-cover-img')) return;
  const aspect = Number(img.parentElement?.dataset.aspect);
  if (aspect) img.classList.toggle('is-wide',img.naturalWidth / img.naturalHeight > aspect);
},true);
