window.openTranslations=function(root){
  const names={en:'영어',mn:'몽골어',vi:'베트남어',ru:'러시아어',zh:'중국어',uz:'우즈베크어',th:'태국어',km:'크메르어',si:'싱할라어',ne:'네팔어'};
  const states={waiting:'대기',working:'번역 중',done:'공개',error:'재시도 대기',hidden:'숨김'};
  let offset=0,timer,revision=0;
  root.innerHTML='<div class="ax-page-h"><h1>자동 번역</h1></div>'+
    '<section class="ax-card ax-form"><h2>한국어 글 발행 시 10개 언어로 자동 공개</h2>'+
    '<p>누가 어디에서 작성해도 성공사례와 최근 소식의 공개 텍스트를 Google에 보내 번역합니다. 이미지 속 글자는 그대로 유지됩니다. 기존 수동 번역은 이 목록에 표시되지 않습니다.</p>'+
    '<p>비공식 서비스라 요청이 제한될 수 있습니다. 실패한 작업은 대기 시간이 지난 뒤 사이트나 이 화면에 접속하면 다시 시도합니다. 법률 용어와 결과를 확인하고 오역은 숨겨 주세요.</p>'+
    '<div class="ax-actions"><button class="ax-btn" id="mt-refresh">새로고침</button> <button class="ax-btn" id="mt-test">예문으로 연결 검사</button> <button class="ax-btn" id="mt-news">최근 소식 누락·실패 번역 복구</button></div>'+
    '<p role="status" id="mt-result"></p><div id="mt-jobs"></div><div class="ax-actions" id="mt-pages"></div></section>';
  const el=id=>root.querySelector('#mt-'+id);
  const message=text=>{el('result').textContent=text;};
  async function api(data){
    const res=await fetch('/api/translations',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
    const out=await res.json();
    if(!res.ok)throw Error(out.error||'요청 실패');
    return out;
  }
  function button(parent,label,fn){
    const b=document.createElement('button');b.className='ax-btn';b.textContent=label;
    b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){message(e.message);}finally{b.disabled=false;}};
    parent.append(b);
  }
  async function load(){
    if(!root.isConnected)return;
    clearTimeout(timer);
    const rev=++revision;
    try{
      const {jobs,more}=await api({action:'status',offset});
      if(rev!==revision||!root.isConnected)return;
      const list=el('jobs');list.replaceChildren();el('pages').replaceChildren();
      if(!jobs.length)list.textContent='아직 자동 번역 작업이 없습니다. 새 한국어 글을 공개하면 여기에 표시됩니다.';
      let last='';
      for(const j of jobs){
        if(last!==j.kind+j.source){
          last=j.kind+j.source;
          const h=document.createElement('h3');h.style.margin='22px 0 8px';
          h.textContent=(j.kind==='blog'?'성공사례 · ':'최근 소식 · ')+j.title;list.append(h);
        }
        const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid #e6ebf2';
        const label=document.createElement('span');label.style.flex='1 1 155px';
        label.textContent=names[j.lang]+' · '+states[j.state]+(j.state==='error'?' ('+new Date(j.due).toLocaleString()+' 이후)':'');
        row.append(label);
        if(j.state==='done'){
          const a=document.createElement('a');a.href='/'+j.kind+'?'+new URLSearchParams({id:j.source,lang:j.lang});
          a.target='_blank';a.rel='noopener';a.textContent='번역 보기 ↗';row.append(a);
        }
        if(j.state!=='hidden')button(row,'숨기기',async()=>{
          if(!confirm(names[j.lang]+' 번역을 숨기고 진행 중인 작업을 취소할까요?'))return;
          await api({action:'hide',job:j.job});await load();
        });
        if(['hidden','error'].includes(j.state))button(row,'다시 번역',async()=>{await api({action:'retry',job:j.job});await load();});
        list.append(row);
      }
      if(offset)button(el('pages'),'이전',()=>{offset-=100;return load();});
      if(more)button(el('pages'),'다음',()=>{offset+=100;return load();});
      if(jobs.some(j=>['waiting','working','error'].includes(j.state)))timer=setTimeout(load,15000);
    }catch(e){message(e.message);}
  }
  el('refresh').onclick=load;
  el('news').onclick=async()=>{
    const b=el('news');
    b.disabled=true;
    try{
      const {queued}=await api({action:'recoverNews'});
      message(queued?'공개 소식의 번역 '+queued+'건을 대기열에 추가했습니다.'+(queued===100?' 처리가 끝나면 다시 눌러 나머지 번역을 복구하세요.':''):'복구할 소식 번역이 없습니다.');
      offset=0;await load();
    }catch(e){message(e.message);}finally{b.disabled=false;}
  };
  el('test').onclick=async()=>{
    el('test').disabled=true;message('공개 예문으로 10개 언어를 확인하고 있습니다.');
    try{
      const {results}=await api({action:'test'});
      message('연결 성공 '+results.filter(r=>r.text).length+'/10 · '+results.map(r=>names[r.lang]+' '+(r.text||r.error)).join(' / '));
    }catch(e){message(e.message);}finally{el('test').disabled=false;}
  };
  load();
};
