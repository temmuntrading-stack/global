/* News is stored in D1. All reads and writes here use the verified admin cookie. */
window.openNewsAdmin = function (root, languages, uploadImage) {
  const categories = {notice:'공지사항', office:'사무소 소식', event:'행사·활동', press:'언론보도'};
  const labels = Object.fromEntries(languages.map(lang => [lang.code,lang.label]));
  const pageSize = 20;
  let offset = 0;
  let view = 0;

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = value;
    return node;
  }
  function button(text, click, style = '') {
    const node = element('button','ax-btn ' + style,text);
    node.type = 'button';
    node.onclick = click;
    return node;
  }
  function feedback(text) {
    const message = root.querySelector('[role="status"]');
    if (message) message.textContent = text;
  }
  async function api(query, method = 'GET', payload) {
    const response = await fetch('/api/news' + query, {
      method, credentials:'same-origin',
      ...(payload ? {headers:{'content-type':'application/json'}, body:JSON.stringify(payload)} : {})
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) throw new Error(result?.error || '소식 서버에 연결하지 못했습니다. 다시 시도해 주세요.');
    return result;
  }
  function fillSelect(select, entries, value) {
    for (const [key,label] of entries) select.add(new Option(label,key));
    select.value = value;
  }
  function sizeControl(label, value, min, max, apply) {
    const group = element('div','news-size-control');
    const range = element('input');
    range.type = 'range';
    range.min = min;
    range.max = max;
    range.value = value;
    range.setAttribute('aria-label',label);
    const output = element('span','news-size-value');
    const step = amount => {
      range.value = Math.min(max,Math.max(min,range.valueAsNumber + amount));
      range.oninput();
    };
    const minus = button('−',() => step(-5));
    const plus = button('+',() => step(5));
    minus.setAttribute('aria-label',label + ' 줄이기');
    plus.setAttribute('aria-label',label + ' 늘리기');
    function refresh() {
      output.textContent = range.value + '%';
      range.setAttribute('aria-valuetext',output.textContent);
      minus.disabled = range.valueAsNumber <= min;
      plus.disabled = range.valueAsNumber >= max;
    }
    range.oninput = () => { refresh(); apply(range.valueAsNumber); };
    refresh();
    group.append(element('span','news-size-label',label),output,minus,range,plus);
    return group;
  }
  async function list(notice = '') {
    const generation = ++view;
    root.innerHTML = `<div class="ax-page-h"><h1>최근 소식</h1><button type="button" class="ax-btn pri">새 소식 작성</button></div>
      <p class="news-status" role="status"></p><div class="ax-card news-admin-list"></div><div class="news-actions"></div>`;
    root.querySelector('button').onclick = () => edit();
    const listNode = root.querySelector('.news-admin-list');
    const nav = root.querySelector('.news-actions');
    const loading = element('p','ax-loading','불러오는 중…');
    listNode.append(loading);
    feedback(notice);
    try {
      const data = await api('?manage=1&limit=' + pageSize + '&offset=' + offset);
      if (view !== generation || !root.isConnected) return;
      if (!data.posts.length && offset > 0) { offset -= pageSize; return list(notice); }
      listNode.replaceChildren();
      if (!data.posts.length) listNode.append(element('p','ax-empty','등록된 소식이 없습니다.'));
      for (const post of data.posts) {
        const row = element('div','news-admin-row');
        const info = element('div');
        info.append(element('strong','',post.title), element('small','',
          [post.status === 'published' ? '공개' : '임시 저장', labels[post.lang], categories[post.category],
           new Date(post.updated_at).toLocaleDateString('ko-KR'), post.pinned ? '상단 고정' : ''].filter(Boolean).join(' · ')));
        const controls = element('div','news-actions');
        controls.append(button('수정',async () => {
          try {
            const {post:full} = await api('?manage=1&id=' + encodeURIComponent(post.id));
            if (generation === view) edit(full);
          } catch (error) { if (generation === view) feedback(error.message); }
        }), button('삭제',async event => {
          if (!confirm('“' + post.title + '” 소식을 삭제하시겠습니까?')) return;
          const target = event.currentTarget;
          target.disabled = true;
          try {
            await api('','DELETE',{id:post.id,version:post.version});
            if (generation === view) list('소식을 삭제했습니다.');
          } catch (error) { target.disabled = false; feedback(error.message); }
        },'danger'));
        row.append(info,controls);
        listNode.append(row);
      }
      if (offset) nav.append(button('이전',() => { offset -= pageSize; list(); }));
      if (data.hasMore) nav.append(button('다음',() => { offset += pageSize; list(); }));
    } catch (error) {
      if (view !== generation) return;
      listNode.replaceChildren(button('다시 불러오기',() => list()));
      feedback(error.message);
    }
  }

  function edit(post = {}) {
    ++view;
    root.innerHTML = `<div class="ax-page-h"><h1></h1><button type="button" class="ax-btn">목록으로</button></div>
      <form class="ax-card ax-form news-editor">
        <fieldset><div class="ax-field"><label for="news-title">제목</label><input id="news-title" name="title" maxlength="200" required></div>
        <div class="news-form-pair">
          <div class="ax-field"><label for="news-category">분류</label><select id="news-category" name="category"></select></div>
          <div class="ax-field"><label for="news-lang">게시 언어</label><select id="news-lang" name="lang"></select></div>
        </div>
        <div class="ax-field"><label for="news-cover">대표 사진</label><input id="news-cover" type="file" accept="image/*"><div class="news-cover-preview"></div></div>
        <div class="ax-field"><label>본문</label><div class="news-blocks"></div></div>
        <div class="news-actions news-add"></div>
        <label class="news-pin"><input type="checkbox" name="pinned"> 상단 고정</label>
        <p class="news-status" role="status"></p>
        <div class="news-actions"><button class="ax-btn" name="status" value="draft">임시 저장</button>
          <button class="ax-btn pri" name="status" value="published">공개 저장</button></div></fieldset>
      </form>`;
    root.querySelector('h1').textContent = post.id ? '최근 소식 수정' : '새 소식 작성';
    root.querySelector('.ax-page-h button').onclick = () => list();
    const form = root.querySelector('form');
    const fieldset = form.querySelector('fieldset');
    const fields = form.elements;
    fields.title.value = post.title || '';
    fillSelect(fields.category,Object.entries(categories),post.category || 'notice');
    fillSelect(fields.lang,languages.map(lang => [lang.code,lang.label]),post.lang || 'ko');
    fields.pinned.checked = !!post.pinned;
    const blocks = form.querySelector('.news-blocks');
    const preview = form.querySelector('.news-cover-preview');
    let cover = post.cover || '';
    let coverScale = post.cover_scale ?? 100;
    function showCover() {
      preview.replaceChildren();
      if (!cover) return;
      const frame = createNewsCover(cover,coverScale,'story','대표 사진 미리보기');
      const controls = element('div','news-cover-controls');
      controls.append(sizeControl('대표 사진 배율',coverScale,50,200,value => {
        coverScale = value;
        frame.style.setProperty('--news-cover-zoom',value / 100);
      }),button('대표 사진 제거',() => { cover = ''; coverScale = 100; showCover(); }));
      preview.append(frame,controls);
    }
    function addBlock(block) {
      const row = element('div','news-block');
      row.dataset.type = block.type;
      if (block.type === 'text') {
        const label = element('label','','본문 문단');
        const area = element('textarea');
        area.rows = 4;
        area.value = block.text || '';
        label.append(area);
        row.append(label);
      } else {
        const img = element('img');
        img.src = block.src;
        img.alt = '본문 사진 미리보기';
        row.dataset.src = block.src;
        const photoPreview = element('div','news-body-preview');
        photoPreview.append(img);
        function setWidth(value) {
          row.dataset.width = value;
          img.style.width = value + '%';
        }
        if (block.width != null) setWidth(block.width);
        const label = element('label','','사진 설명');
        const alt = element('input');
        alt.type = 'text';
        alt.maxLength = 250;
        alt.value = block.alt || '';
        label.append(alt);
        row.append(photoPreview,sizeControl('본문 사진 너비',block.width ?? 100,25,100,setWidth),label);
      }
      const controls = element('div','news-actions');
      controls.append(button('위로',() => { if (row.previousElementSibling) blocks.insertBefore(row,row.previousElementSibling); }),
        button('아래로',() => { if (row.nextElementSibling) blocks.insertBefore(row.nextElementSibling,row); }),
        button('제거',() => row.remove()));
      row.append(controls);
      blocks.append(row);
    }
    async function upload(input, done) {
      const file = input.files[0];
      if (!file) return;
      fieldset.disabled = true;
      feedback('사진을 업로드하고 있습니다…');
      try {
        const url = await uploadImage(file);
        if (form.isConnected) { done(url); feedback('사진을 추가했습니다. 글을 저장해 주세요.'); }
      } catch (error) { if (form.isConnected) feedback(error.message); }
      finally { fieldset.disabled = false; input.value = ''; }
    }
    showCover();
    fields['news-cover'].onchange = event => upload(event.target,url => { cover = url; coverScale = 100; showCover(); });
    (post.body?.length ? post.body : [{type:'text',text:''}]).forEach(addBlock);
    const input = element('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.hidden = true;
    input.onchange = () => upload(input,src => addBlock({type:'image',src,width:75}));
    form.querySelector('.news-add').append(button('문단 추가',() => addBlock({type:'text',text:''})),
      button('본문 사진 추가',() => input.click()),input);
    form.onsubmit = async event => {
      event.preventDefault();
      const status = event.submitter?.value || 'draft';
      const body = Array.from(blocks.children,row => row.dataset.type === 'text'
        ? {type:'text',text:row.querySelector('textarea').value}
        : {type:'image',src:row.dataset.src,alt:row.querySelector('input[type=text]').value,
          width:row.dataset.width ? Number(row.dataset.width) : undefined});
      const payload = {title:fields.title.value, category:fields.category.value, lang:fields.lang.value,
        pinned:fields.pinned.checked, status, cover, cover_scale:coverScale, body};
      if (post.id) Object.assign(payload,{id:post.id,version:post.version});
      fieldset.disabled = true;
      feedback('저장 중…');
      try {
        await api('',post.id ? 'PUT' : 'POST',payload);
        if (form.isConnected) { offset = 0; list(status === 'published' ? '소식을 공개했습니다.' : '소식을 임시 저장했습니다.'); }
      } catch (error) { if (form.isConnected) feedback(error.message); }
      finally { fieldset.disabled = false; }
    };
  }
  list();
};
