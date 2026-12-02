(() => {
  const home = document.getElementById('recent-news');
  const page = document.getElementById('news-page');
  if (!home && !page) return;

  // title, archive link, notice, office, event, press, pinned, empty, missing, error
  const copy = {
    ko:['최근 소식','전체 소식 보기','공지사항','사무소 소식','행사·활동','언론보도','고정','등록된 소식이 없습니다.','소식을 찾을 수 없습니다.','소식을 불러오지 못했습니다.'],
    en:['Latest news','View all news','Notice','Office news','Events & activities','Press','Pinned','No news has been published yet.','News item not found.','Could not load the news.'],
    vi:['Tin mới','Xem tất cả tin','Thông báo','Tin văn phòng','Sự kiện và hoạt động','Báo chí','Đã ghim','Chưa có tin nào.','Không tìm thấy bài viết.','Không thể tải tin.'],
    ru:['Последние новости','Все новости','Объявления','Новости офиса','Мероприятия','Пресса','Закреплено','Новостей пока нет.','Новость не найдена.','Не удалось загрузить новости.'],
    zh:['最新动态','查看全部动态','公告','事务所动态','活动','媒体报道','置顶','暂无动态。','未找到这篇动态。','无法加载动态。'],
    uz:['So‘nggi yangiliklar','Barcha yangiliklar','E’lonlar','Idora yangiliklari','Tadbirlar','Matbuot','Mahkamlangan','Hozircha yangiliklar yo‘q.','Yangilik topilmadi.','Yangiliklarni yuklab bo‘lmadi.'],
    th:['ข่าวล่าสุด','ดูข่าวทั้งหมด','ประกาศ','ข่าวสำนักงาน','กิจกรรม','ข่าวจากสื่อ','ปักหมุด','ยังไม่มีข่าว','ไม่พบข่าวนี้','โหลดข่าวไม่สำเร็จ'],
    km:['ព័ត៌មានថ្មីៗ','មើលព័ត៌មានទាំងអស់','សេចក្តីជូនដំណឹង','ព័ត៌មានការិយាល័យ','ព្រឹត្តិការណ៍ និងសកម្មភាព','សារព័ត៌មាន','បានខ្ទាស់','មិនទាន់មានព័ត៌មានទេ។','រកមិនឃើញព័ត៌មាននេះទេ។','មិនអាចផ្ទុកព័ត៌មានបានទេ។'],
    si:['නවතම පුවත්','සියලු පුවත් බලන්න','නිවේදන','කාර්යාල පුවත්','උත්සව සහ ක්‍රියාකාරකම්','මාධ්‍ය වාර්තා','ඉහළින් රඳවා ඇත','තවම පුවත් පළ කර නැත.','පුවත හමු නොවීය.','පුවත් පූරණය කළ නොහැකි විය.'],
    ne:['ताजा समाचार','सबै समाचार हेर्नुहोस्','सूचना','कार्यालय समाचार','कार्यक्रम तथा गतिविधि','प्रेस कभरेज','शीर्षमा राखिएको','अहिलेसम्म समाचार प्रकाशित भएको छैन।','समाचार फेला परेन।','समाचार लोड गर्न सकिएन।'],
    mn:['Сүүлийн үеийн мэдээ','Бүх мэдээг үзэх','Зарлал','Товчооны мэдээ','Арга хэмжээ','Хэвлэл мэдээлэл','Онцолсон','Одоогоор мэдээ байхгүй байна.','Мэдээ олдсонгүй.','Мэдээг ачаалж чадсангүй.']
  };
  const categoryIndex = {notice:2,office:3,event:4,press:5};
  const storyLabels = {
    ko:['자세히 보기','일시 정지','자동 재생'], en:['Read more','Pause','Play'],
    vi:['Xem chi tiết','Tạm dừng','Phát'], ru:['Подробнее','Приостановить','Воспроизвести'],
    zh:['查看详情','暂停','播放'], uz:['Batafsil','Pauza','Davom ettirish'],
    th:['อ่านเพิ่มเติม','หยุดชั่วคราว','เล่น'], km:['អានបន្ថែម','ផ្អាក','ចាក់បន្ត'],
    si:['වැඩිදුර කියවන්න','විරාමය','ධාවනය කරන්න'], ne:['विस्तृत हेर्नुहोस्','रोक्नुहोस्','चलाउनुहोस्'],
    mn:['Дэлгэрэнгүй үзэх','Түр зогсоох','Үргэлжлүүлэх']
  };
  const pageLabels = {
    ko:['이전','다음'], en:['Previous','Next'], vi:['Trước','Sau'], ru:['Назад','Далее'],
    zh:['上一页','下一页'], uz:['Oldingi','Keyingi'], th:['ก่อนหน้า','ถัดไป'], km:['មុន','បន្ទាប់'],
    si:['පෙර','ඊළඟ'], ne:['अघिल्लो','अर्को'], mn:['Өмнөх','Дараах']
  };
  const pageSize = 12;
  let previousLang;
  let activeRequest;
  const reel = home ? createReel() : null;

  function node(tag, className, value) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value != null) el.textContent = value;
    return el;
  }
  function url(lang, params = {}) {
    return 'news.html?' + new URLSearchParams({lang,...params});
  }
  function link(className, label, href) {
    const el = node('a',className,label);
    el.href = href;
    return el;
  }
  function image(src, alt) {
    const el = node('img');
    el.src = src;
    el.alt = alt;
    el.loading = 'lazy';
    return el;
  }
  function publishedDate(post, lang) {
    const date = new Date(post.published_at);
    const time = node('time','',date.toLocaleDateString(lang,{year:'numeric',month:'short',day:'numeric',timeZone:'Asia/Seoul'}));
    time.dateTime = date.toISOString();
    return time;
  }
  function metadata(post, strings, lang) {
    const line = node('div','news-meta');
    if (post.pinned) line.append(node('span','news-pinned',strings[6]));
    line.append(node('span','news-category',strings[categoryIndex[post.category]]),publishedDate(post,lang));
    return line;
  }
  function card(post, strings, lang) {
    const item = link('news-card',null,url(lang,{id:post.id}));
    if (post.cover) {
      item.append(createNewsCover(post.cover,post.cover_scale,'list'));
    } else {
      item.classList.add('news-text-card','news-' + post.category);
    }
    const body = node('div','news-card-body');
    body.append(metadata(post,strings,lang),node('h2','',post.title));
    item.append(body);
    return item;
  }
  function story(post, strings, lang) {
    const item = link('news-card news-story',null,url(lang,{id:post.id}));
    item.dataset.category = post.category;
    if (post.cover) {
      item.append(createNewsCover(post.cover,post.cover_scale,'story'));
    }
    const heading = node('div','news-story-heading');
    heading.append(node('h3','',post.title),publishedDate(post,lang));
    const foot = node('div','news-story-foot');
    if (post.pinned) foot.append(node('span','news-story-tag',strings[6]));
    foot.append(node('span','news-story-tag',strings[categoryIndex[post.category]]));
    const action = node('span','news-story-action',storyLabels[lang][0]);
    const arrow = node('span','', '→');
    arrow.setAttribute('aria-hidden','true');
    action.append(arrow);
    foot.append(action);
    item.append(heading,foot);
    return item;
  }

  function createReel() {
    const rail = document.getElementById('news-cards');
    const run = rail.firstElementChild;
    const toggle = document.getElementById('news-motion');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let labels = storyLabels.ko, paused = false, hovering = false, touching = false, visible = false;
    let openAtNews = location.hash === '#recent-news';
    let cycle = 0, frame = 0, lastTime = 0, offset = 0;

    function tick(time) {
      // Retain the fractional position even on browsers that round scrollLeft to integers.
      if (lastTime) offset = (offset + Math.min(time - lastTime,64) * 0.032) % cycle;
      rail.scrollLeft = offset;
      lastTime = time;
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      const canMove = cycle > 0 && !reduced.matches;
      toggle.hidden = !canMove;
      toggle.textContent = labels[paused ? 2 : 1];
      toggle.classList.toggle('is-paused',paused);
      const play = canMove && visible && !document.hidden && !paused && !hovering && !touching && !rail.contains(document.activeElement);
      if (play && !frame) {
        offset = rail.scrollLeft % cycle;
        lastTime = 0;
        frame = requestAnimationFrame(tick);
      } else if (!play && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }
    function layout() {
      const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
      cycle = !home.hidden && run.children.length > 1 ? run.getBoundingClientRect().width + gap : 0;
      const copies = cycle && !reduced.matches ? Math.ceil(rail.clientWidth / cycle) : 0;
      while (rail.children.length > copies + 1) rail.lastElementChild.remove();
      while (rail.children.length < copies + 1) {
        const repeat = run.cloneNode(true);
        repeat.setAttribute('aria-hidden','true');
        repeat.querySelectorAll('a').forEach(a => { a.tabIndex = -1; });
        rail.append(repeat);
      }
      sync();
    }
    toggle.addEventListener('click',() => { paused = !paused; sync(); });
    rail.addEventListener('pointerenter',event => { hovering = event.pointerType !== 'touch'; sync(); });
    rail.addEventListener('pointerleave',() => { hovering = false; sync(); });
    rail.addEventListener('touchstart',() => { touching = true; sync(); },{passive:true});
    const release = () => { touching = false; sync(); };
    rail.addEventListener('touchend',release,{passive:true});
    rail.addEventListener('touchcancel',release,{passive:true});
    rail.addEventListener('focusin',sync);
    rail.addEventListener('focusout',() => queueMicrotask(sync));
    rail.addEventListener('error',event => {
      if (event.target.classList?.contains('news-cover-img')) event.target.parentElement.hidden = true;
    },true);
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',layout);
    new ResizeObserver(layout).observe(rail);
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(rail);
    return (posts,strings,lang) => {
      labels = storyLabels[lang];
      rail.replaceChildren(run);
      run.replaceChildren(...posts.map(post => story(post,strings,lang)));
      rail.classList.toggle('is-single',posts.length === 1);
      rail.scrollLeft = offset = 0;
      home.hidden = !posts.length;
      layout();
      if (openAtNews && posts.length && location.hash === '#recent-news') {
        openAtNews = false;
        home.scrollIntoView({block:'start',behavior:'instant'});
      }
    };
  }
  async function detail(post, strings, lang) {
    const article = node('article','news-article');
    article.append(link('news-back', '← ' + strings[1], url(lang)),metadata(post,strings,lang),node('h1','',post.title));
    if (post.cover) article.append(createNewsCover(post.cover,post.cover_scale,'detail'));
    for (const block of post.body) {
      if (block.type === 'rich') {
        const {renderNewsRich} = await import('./news-rich.mjs');
        article.append(renderNewsRich(block.ops));
      }
      if (block.type === 'text') article.append(node('p','news-paragraph',block.text));
      if (block.type === 'image') {
        const figure = node('figure');
        if (block.width != null) {
          figure.className = 'news-sized-photo';
          figure.style.width = block.width + '%';
        }
        figure.append(image(block.src,block.alt));
        if (block.alt) figure.append(node('figcaption','',block.alt));
        article.append(figure);
      }
    }
    return article;
  }
  async function load() {
    const selected = window.getLang();
    const lang = Object.hasOwn(copy,selected) ? selected : 'ko';
    const strings = copy[lang];
    const brand = window.I18N[lang]['brand.name'];
    if (page && previousLang && previousLang !== lang) history.replaceState(null,'',url(lang));
    previousLang = lang;
    if (activeRequest) activeRequest.abort();
    const request = new AbortController();
    activeRequest = request;
    const params = new URLSearchParams(location.search);
    const id = page && params.get('id');
    const number = Number(params.get('page'));
    const current = Number.isSafeInteger(number) && number > 0 && number < 1000000 ? number : 1;
    const limit = home ? 3 : pageSize;
    const query = new URLSearchParams(id ? {lang,id} : {lang,limit,offset:home ? 0 : (current-1)*limit});
    if (home) {
      home.hidden = true;
      const all = document.getElementById('news-all');
      all.textContent = strings[1];
      all.href = url(lang);
    } else {
      document.title = strings[0] + ' — ' + brand;
      page.replaceChildren(node('h1','sec-title',strings[0]));
      page.setAttribute('aria-busy','true');
    }
    try {
      const response = await fetch('/api/news?' + query,{signal:request.signal});
      if (!response.ok) throw new Error(response.status === 404 ? strings[8] : strings[9]);
      const data = await response.json();
      if (request !== activeRequest) return;
      if (id) {
        const article = await detail(data.post,strings,lang);
        if (request !== activeRequest) return;
        page.replaceChildren(article);
        document.title = data.post.title + ' — ' + brand;
      } else if (home) {
        reel(data.posts,strings,lang);
      } else {
        const grid = node('div','news-grid');
        grid.append(...data.posts.map(post => card(post,strings,lang)));
        page.append(data.posts.length ? grid : node('p','news-message',strings[7]));
        const nav = node('nav','news-pagination');
        const [prev,next] = pageLabels[lang];
        if (current > 1) nav.append(link('btn btn--ghost','← ' + prev,url(lang,{page:current-1})));
        if (data.hasMore) nav.append(link('btn btn--ghost',next + ' →',url(lang,{page:current+1})));
        if (nav.childElementCount) page.append(nav);
      }
    } catch (error) {
      if (request !== activeRequest) return;
      if (page) page.append(node('p','news-message',[strings[8],strings[9]].includes(error.message) ? error.message : strings[9]), link('btn btn--ghost',strings[1],url(lang)));
    } finally {
      if (page && request === activeRequest) page.removeAttribute('aria-busy');
    }
  }
  document.addEventListener('langchange',load);
  load();
})();
