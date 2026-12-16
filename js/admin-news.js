/* News is stored in D1. All reads and writes here use the verified admin cookie. */
window.openNewsAdmin = function (root, languages, uploadImage, createPostEditor) {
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
    root.classList.remove('ax-editor-page');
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

  async function edit(post = {}) {
    const generation = ++view;
    let content;
    try { content = await import('./news-rich.mjs'); }
    catch { feedback('편집기를 불러오지 못했습니다. 다시 시도해 주세요.'); return; }
    if (generation !== view || !root.isConnected) return;
    root.classList.add('ax-editor-page');
    root.innerHTML = `<div class="ax-page-h"><h1></h1><button type="button" class="ax-btn">목록으로</button></div>
      <form class="news-editor">
        <fieldset><section class="ax-card ax-form"><div class="ax-field"><input class="ax-title-input" aria-label="제목" placeholder="제목을 입력하세요" id="news-title" name="title" maxlength="200" required></div>
        <div class="news-form-pair">
          <div class="ax-field"><label for="news-category">카테고리</label><select id="news-category" name="category"></select></div>
          <div class="ax-field"><label for="news-lang">원문 언어 <span class="ax-muted-c">(한국어 공개 시 자동 번역)</span></label><select id="news-lang" name="lang"></select></div>
        </div>
        <div class="ax-field"><label for="news-cover">대표 이미지 <span class="ax-muted-c">(자동 WebP · R2 저장)</span></label><input id="news-cover" type="file" accept="image/*"><div class="news-cover-preview"></div></div></section>
        <section class="ax-card ax-editor-card"><div id="news-body"></div></section>
        <div class="news-image-settings ax-card ax-form" hidden></div>
        <label class="news-pin"><input type="checkbox" name="pinned"> 상단 고정</label>
        <p class="ax-note">한국어 소식을 공개하면 공개 텍스트가 Google로 전송되고 10개 언어로 번역되는 순서대로 공개됩니다. 개인정보를 지운 후 발행해 주세요. 임시 저장 글과 이미지 속 글자는 번역하지 않습니다.</p>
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
    const editor = createPostEditor(form.querySelector('#news-body'));
    if (!editor) {
      fieldset.disabled = true;
      feedback('본문 편집기를 불러오지 못했습니다. 페이지를 새로고침해 주세요.');
      return;
    }
    editor.root.setAttribute('aria-label','소식 본문');
    editor.setContents(content.newsEditorOps(post.body),'silent');
    editor.history.clear();
    const preview = form.querySelector('.news-cover-preview');
    let cover = post.cover || '';
    let coverScale = post.cover_scale ?? 100;
    function showCover() {
      preview.replaceChildren();
      if (!cover) return;
      const frame = createNewsCover(cover,coverScale,'list','목록 미리보기');
      const controls = element('div','news-cover-controls');
      const detail = createNewsCover(cover,coverScale,'detail','상세 페이지 미리보기');
      controls.append(element('span','ax-note','홈과 목록에는 사진 전체가 표시됩니다. 배율은 상세 페이지에만 적용됩니다.'),sizeControl('상세 사진 배율',coverScale,50,200,value => {
        coverScale = value;
        detail.style.setProperty('--news-cover-zoom',value / 100);
      }),button('대표 사진 제거',() => { cover = ''; coverScale = 100; showCover(); }));
      preview.append(frame,controls,detail);
    }
    const settings = form.querySelector('.news-image-settings');
    function editPhoto(img) {
      settings.replaceChildren();
      settings.hidden = !img;
      if (!img) return;
      function format(name, value) {
        if (editor.root.contains(img)) editor.formatText(editor.getIndex(Quill.find(img)),1,name,value,'user');
      }
      const label = element('label','ax-field','사진 설명');
      const alt = element('input');
      alt.maxLength = 250;
      alt.value = img.alt;
      alt.oninput = () => format('alt',alt.value);
      label.append(alt);
      const measured = Math.round(img.getBoundingClientRect().width * 100 / (editor.root.clientWidth || 1));
      const width = parseInt(img.getAttribute('width'),10) || Math.max(25,Math.min(100,measured));
      settings.append(sizeControl('본문 사진 너비',width,25,100,value => format('width',value + '%')),label);
    }
    editor.root.addEventListener('click',event => editPhoto(event.target.closest('img')));
    editor.on('selection-change',range => {
      if (!range) return;
      const leaf = range.length === 1 && editor.getLeaf(range.index)[0];
      editPhoto(leaf?.domNode?.tagName === 'IMG' ? leaf.domNode : null);
    });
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
    form.onsubmit = async event => {
      event.preventDefault();
      const status = event.submitter?.value || 'draft';
      if (fieldset.disabled) return;
      if (editor.pendingImageUploads) { feedback('본문 사진 업로드가 끝난 뒤 저장해 주세요.'); return; }
      let body;
      try { body = [{type:'rich',ops:content.cleanNewsOps(editor.getContents().ops)}]; }
      catch (error) { feedback(error.message); return; }
      const payload = {title:fields.title.value, category:fields.category.value, lang:fields.lang.value,
        pinned:fields.pinned.checked, status, cover, cover_scale:coverScale, body};
      if (post.id) Object.assign(payload,{id:post.id,version:post.version});
      fieldset.disabled = true;
      editor.disable();
      feedback('저장 중…');
      try {
        await api('',post.id ? 'PUT' : 'POST',payload);
        if (form.isConnected) { offset = 0; list(status === 'published' ? '소식을 공개했습니다.' : '소식을 임시 저장했습니다.'); }
      } catch (error) { if (form.isConnected) feedback(error.message); }
      finally { fieldset.disabled = false; if (form.isConnected) editor.enable(); }
    };
  }
  list();
};
