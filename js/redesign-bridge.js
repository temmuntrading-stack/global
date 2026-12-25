(()=>{const q=new URLSearchParams(location.search);let active=['globallaw.co.kr','www.globallaw.co.kr'].includes(location.hostname)||q.get('from')==='redesign';try{if(active)sessionStorage.setItem('glo-redesign','1');active=active||sessionStorage.getItem('glo-redesign')==='1'}catch(e){}if(!active)return;
const s=document.createElement('link');s.rel='stylesheet';s.href='/css/redesign-bridge.css';document.head.appendChild(s);
function sync(){const lang=window.getLang?window.getLang():'ko';const loc={ru:'/',ko:'/ko/',en:'/en/',vi:'/vi/',mn:'/mn/'}[lang]||('/legacy-home.html?lang='+encodeURIComponent(lang));document.querySelectorAll('a[href="index.html"],a[href="/index.html"],a[href="/"]').forEach(a=>{a.dataset.redesignHome='1';a.href=loc});document.querySelectorAll('[data-redesign-home]').forEach(a=>a.href=loc);}
sync();document.addEventListener('langchange',sync);
const form=document.querySelector('#consultForm');if(form&&!['globallaw.co.kr','www.globallaw.co.kr'].includes(location.hostname)){
  const b=form.querySelector('button[type="submit"]');if(b)b.disabled=true;
  const note=document.createElement('p');note.setAttribute('role','status');note.style.cssText='padding:12px;border:1px solid #b3a88f;color:#17253a;background:#f8f7f3';
  const lang=window.getLang?window.getLang():'ko';note.textContent=({ru:'Тестовая версия: заявки не отправляются.',ko:'테스트 버전입니다. 상담 신청은 전송되지 않습니다.',en:'Test preview: consultation submissions are disabled.',vi:'Bản thử nghiệm: không gửi yêu cầu tư vấn.',mn:'Туршилтын хувилбар: хүсэлт илгээхгүй.'})[lang]||'Test preview: consultation submissions are disabled.';
  form.prepend(note);form.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true);
}

})();
