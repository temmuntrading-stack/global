(()=>{
'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const lang=()=>window.getLang(),t=k=>window.I18N[lang()]?.[k]||window.I18N.en[k]||window.I18N.ko[k]||k;
// Reuse the published site's translation keys for every language.
const keys={vision:'about.title',listen:'about.v3.d',expert:'about.v2.d',care:'about.v4.d',practice:'home.cat.title',values:'about.values.eyebrow',contact:'contact.title',news:'nav.news',cases:'nav.blog',
 h0:'hb1.t',h1:'hb4.t',h2:'hb2.t',h3:'hb3.t',h4:'hb5.t'};
const copy=k=>t(keys[k]);
function heading(el,text,bold=false){
 el.replaceChildren();text.split('\n').forEach((line,i)=>{if(i)el.append(document.createElement('br'));const s=document.createElement(bold&&i?'b':'span');s.textContent=line+(i?'':' ');el.append(s)});
}
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -5%'});
function reveal(){all('.rise:not(.in)').forEach(el=>io.observe(el))}
const hero=$('.cinema'),slides=all('.frames img'),dial=$('.dial');
let current=0,elapsed=0,last=0,playing=motion;
function showSlide(index,reset=true){
 current=(index+slides.length)%slides.length;
 slides.forEach((s,i)=>s.classList.toggle('current',i===current));
 const story=$('.story');story.querySelector('h1').textContent=copy('h'+current).replaceAll('\n',' ');story.querySelector('p').textContent=t(keys['h'+current].replace('.t','.sub'));
 const link=story.querySelector('a');
 link.href=['contact','civil','practice','industrial-accident','about'][current]+'.html?lang='+lang();
 link.textContent=t('common.more')+'  →';
 story.style.animation='none';void story.offsetWidth;story.style.animation='';
 if(reset)elapsed=0;
}
function syncPlay(){hero.classList.toggle('paused',!playing);dial.setAttribute('aria-label',playing?'Pause':'Play');dial.title=lang()==='ko'?(playing?'일시정지':'재생'):dial.getAttribute('aria-label')}
dial.onclick=()=>{playing=!playing;syncPlay()};
$('.prev').onclick=()=>showSlide(current-1);$('.next').onclick=()=>showSlide(current+1);
function swipe(el,fn){let start;el.addEventListener('touchstart',e=>{start=e.touches[0]},{passive:true});el.addEventListener('touchend',e=>{if(!start)return;const p=e.changedTouches[0],dx=p.clientX-start.clientX,dy=p.clientY-start.clientY;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))fn(dx<0?1:-1);start=null},{passive:true})}
swipe(hero,n=>showSlide(current+n));
function tick(now){
 const delta=Math.min(100,now-last);last=now;
 if(playing&&!hero.matches(":focus-within:has(.story a:focus)")&&!document.hidden&&scrollY<hero.offsetHeight&&!document.body.classList.contains('menu-open')){
   elapsed+=delta;if(elapsed>=5000)showSlide(current+1);
   $('.elapsed').style.strokeDashoffset=100-elapsed/50;
 }
 requestAnimationFrame(tick);
}
const practices=[
 ['civil','civil','ncat.1','area.civil.desc'],['criminal','criminal','ncat.2','area.criminal.desc'],
 ['family','divorce','ncat.3','ql.family'],['visa','visa-invitation','cat.immigration','area.immigration.desc'],
 ['labor','industrial-accident','cat.labor','area.labor.desc']
];
const panels=$('.panels');
function expand(a){for(const item of panels.children)item.classList.toggle('active',item===a)}
function areas(){
 panels.replaceChildren();
 practices.forEach(([img,path,title,desc],i)=>{
  const a=document.createElement('a');a.href=path+'.html';a.classList.toggle('active',i===1);
  a.innerHTML='<img loading="lazy" alt="" src="design/'+img+'.webp"><div><h3></h3><div class="extra"><div><p></p><i>→</i></div></div></div>';
  a.querySelector('h3').textContent=t(title);
  a.querySelector('p').textContent=t(desc);
  a.onmouseenter=()=>{if(matchMedia('(hover:hover)').matches)expand(a)};
  a.onfocus=()=>{if(a.matches(':focus-visible'))expand(a)};
  a.onclick=e=>{if(!a.classList.contains('active')){e.preventDefault();expand(a)}};
  panels.append(a);
 });
}
function values(){
 const root=$('.value-cards');root.replaceChildren();
 for(const pair of [[['books',1],['meeting',2]],[['city',3],['teamwork',4]]]){
  const col=document.createElement('div');root.append(col);
  for(const [img,n] of pair){
   const a=document.createElement('a');a.href='about.html';a.className='rise';
   a.innerHTML='<span class="photo"><img loading="lazy" src="design/'+img+'.webp" alt=""></span><div class="vtext"><strong></strong><p></p></div>';
   a.querySelector('strong').textContent=t('about.v'+n+'.t');
   a.querySelector('p').textContent=t('about.v'+n+'.d');col.append(a);
  }
 }
}
const cards=$('.value-cards');
setInterval(()=>{
 if(!motion||innerWidth>800||document.hidden||cards.matches(':hover,:focus-within'))return;
 const items=Array.from(cards.querySelectorAll('a'));
 const i=items.findIndex(a=>a.offsetLeft>cards.scrollLeft+cards.clientWidth*.5);
 cards.scrollTo({left:i<0?0:items[i].offsetLeft,behavior:'smooth'});
},5000);
let rev=0;const timers=new Map();
async function rail(kind,version){
 const news=kind==='news',section=$(news?'#recent-news':'#cases'),l=lang();
 clearInterval(timers.get(kind));section.hidden=true;
 let posts;
 try{const r=await fetch('/api/'+kind+'?lang='+encodeURIComponent(l)+'&limit=8');if(!r.ok)return;posts=(await r.json()).posts}catch{return}
 if(version!==rev||!posts?.length)return;
 section.hidden=false;section.innerHTML='<div class="rail-head rise"><small></small><h2></h2><a class="more">MORE VIEW <i>→</i></a><div class="rail-controls"><span class="meter"><i></i></span><b></b><span class="total"></span><button aria-label="Previous">‹</button><button aria-label="Next">›</button><button class="toggle"></button></div></div><div class="rail-mask rise"><div class="tiles"></div></div>';
 section.querySelector('small').textContent=news?'NEWS':'SUCCESS STORIES';
 heading(section.querySelector('h2'),copy(news?'news':'cases'),true);
 section.querySelector('.more').href=kind+'.html?lang='+l;
 const track=section.querySelector('.tiles'),controls=section.querySelector('.rail-controls'),buttons=controls.querySelectorAll('button');
 track.classList.toggle('pair',posts.length===2);
 let pos=0,auto=motion,hover=false;
 const pad=i=>String(i).padStart(2,'0');
 function tile(p,i,clone){
  const a=document.createElement('a');a.href=kind+'.html?'+new URLSearchParams({id:p.id,lang:l});
  if(clone){a.inert=true;a.setAttribute('aria-hidden','true')}
  a.innerHTML='<span class="photo"><img loading="lazy" alt=""></span><strong></strong><p></p>';
  const img=a.querySelector('img'),fallback='design/'+['justice','court','paper','meeting'][i%4]+'.webp';
  img.onerror=()=>{img.onerror=null;img.src=fallback};img.src=p.cover||p.image||fallback;
  if(news && p.cover)img.style.scale=String(Math.max(1,Math.min(4,Number(p.cover_scale||100)/100)));
  a.querySelector('strong').textContent=p.title;a.querySelector('p').textContent=news?new Date(p.published_at).toLocaleDateString(l):p.excerpt;
  a.onfocus=()=>{if(a.matches(':focus-visible'))move(i,false)};track.append(a);
 }
 posts.forEach((p,i)=>tile(p,i,false));
 if(posts.length>1)for(let i=0;i<4;i++){
  const j=i%posts.length;tile(posts[j],j,false);const a=track.lastElementChild;a.tabIndex=-1;a.setAttribute('aria-hidden','true');
 }
 controls.hidden=posts.length<2;
 function move(n,animate=true){
  if(!track.firstChild)return;
  const width=track.firstChild.getBoundingClientRect().width+parseFloat(getComputedStyle(track).gap);
  if(pos===posts.length&&n>pos){move(0,false);void track.offsetWidth;n=1}
  pos=n<0?posts.length-1:n;
  track.style.transition=animate?'':'none';track.style.transform='translateX('+(-pos*width)+'px)';
  const at=pos%posts.length+1;controls.querySelector('b').textContent=pad(at);controls.querySelector('.total').textContent='/ '+pad(posts.length);
  controls.querySelector('.meter i').style.width=at/posts.length*100+'%';
 }
 track.ontransitionend=e=>{if(e.target===track&&pos===posts.length)move(0,false)};
 buttons[0].onclick=()=>move(pos-1);buttons[1].onclick=()=>move(pos+1);
 function toggle(){buttons[2].textContent=auto?'Ⅱ':'▶';buttons[2].setAttribute('aria-label',auto?'Pause':'Play')}
 buttons[2].onclick=()=>{auto=!auto;toggle()};
 section.onmouseenter=()=>hover=true;section.onmouseleave=()=>hover=false;
 swipe(track,n=>move(pos+n));new ResizeObserver(()=>move(pos,false)).observe(track);
 if(posts.length>1)timers.set(kind,setInterval(()=>{if(auto&&!hover&&!document.hidden&&!section.contains(document.activeElement))move(pos+1)},5000));
 move(0,false);toggle();reveal();
}
const copyLabels={
 ko:['주소 복사','주소를 복사했습니다','선택된 주소를 복사해 주세요'],
 en:['Copy address','Address copied','Copy the selected address'],
 vi:['Sao chép địa chỉ','Đã sao chép','Hãy sao chép địa chỉ đã chọn'],
 ru:['Копировать адрес','Адрес скопирован','Скопируйте выделенный адрес'],
 zh:['复制地址','地址已复制','请复制选中的地址'],
 uz:['Manzilni nusxalash','Manzil nusxalandi','Tanlangan manzildan nusxa oling'],
 th:['คัดลอกที่อยู่','คัดลอกแล้ว','โปรดคัดลอกที่อยู่ที่เลือก'],
 km:['ចម្លងអាសយដ្ឋាន','បានចម្លង','សូមចម្លងអាសយដ្ឋានដែលបានជ្រើសរើស'],
 si:['ලිපිනය පිටපත් කරන්න','පිටපත් කරන ලදී','තෝරාගත් ලිපිනය පිටපත් කරන්න'],
 ne:['ठेगाना प्रतिलिपि गर्नुहोस्','प्रतिलिपि भयो','चयन गरिएको ठेगाना प्रतिलिपि गर्नुहोस्'],
 mn:['Хаяг хуулах','Хаягийг хууллаа','Сонгосон хаягийг хуулна уу']
};
const copyButton=$('#copy-office'),address=$('#office-address');
let copyTimer;
function copyStatus(i=0){copyButton.querySelector('span').textContent=(copyLabels[lang()]||copyLabels.en)[i]}
copyButton.onclick=async()=>{
 clearTimeout(copyTimer);
 try{
  await navigator.clipboard.writeText(address.innerText.replace(/\s+/g,' ').trim());
  copyStatus(1);
 }catch{
  const range=document.createRange(),selection=window.getSelection();
  range.selectNodeContents(address);selection.removeAllRanges();selection.addRange(range);copyStatus(2);
 }
 copyTimer=setTimeout(()=>copyStatus(),3500);
};
const clamp=x=>Math.max(0,Math.min(1,x));
function scroll(){
 if(!motion)return;
 const h=innerHeight,rect=$('.values').getBoundingClientRect(),stage=$('.value-stage');
 const progress=clamp((116-rect.top)/Math.max(1,rect.height-stage.offsetHeight));
 hero.style.setProperty('--drift',Math.min(h,scrollY)*.18+'px');
 cards.style.setProperty('--travel',((.5-progress)*.7*cards.offsetHeight)+'px');
}
function render(){
 rev++;
 copyStatus();
 all('[data-copy]').forEach(el=>heading(el,copy(el.dataset.copy),el.dataset.copy==='contact'));
 showSlide(current,false);syncPlay();areas();values();rail('news',rev);rail('blog',rev);reveal();scroll();
}
document.addEventListener('langchange',render);addEventListener('scroll',scroll,{passive:true});addEventListener('resize',scroll);
// News and case rows load asynchronously above the map. Keep direct links
// aligned until the visitor starts interacting with the page.
if(location.hash==='#directions'){
 const target=$('#directions'),stop=new AbortController();
 const align=()=>target.scrollIntoView({block:'start',behavior:'instant'});
 const observer=new ResizeObserver(align);
 observer.observe($('main'));
 const release=()=>{observer.disconnect();stop.abort()};
 for(const event of ['wheel','touchstart','pointerdown','keydown','hashchange','pagehide']){
  addEventListener(event,release,{passive:true,signal:stop.signal});
 }
 addEventListener('load',align,{once:true,signal:stop.signal});
 align();
}
render();requestAnimationFrame(tick);
})();
