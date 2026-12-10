(()=>{
 const page=location.pathname.split('/').pop().replace(/\.html$/,'');
 const images={
  about:['seoul','OUR FIRM'],practice:['books','PRACTICE AREAS'],resources:['teamwork','COMMUNITY'],
  news:['city','NEWS'],blog:['justice','SUCCESS STORIES'],contact:['consult','CONTACT'],
  terms:['paper','TERMS OF USE'],privacy:['books','PRIVACY POLICY'],
  civil:['civil','CIVIL LITIGATION'],criminal:['criminal','CRIMINAL DEFENSE'],divorce:['family','FAMILY LAW'],
  administrative:['court','ADMINISTRATIVE LITIGATION'],'admin-appeal':['books','ADMINISTRATIVE APPEALS'],
  'traffic-accident':['highway','TRAFFIC ACCIDENTS'],'industrial-accident':['labor','INDUSTRIAL ACCIDENTS'],
  'visa-invitation':['visa','VISA & INVITATION'],'immigration-overstay':['listen','IMMIGRATION'],
  'investment-visa':['meeting','INVESTMENT VISA']
 };
 const [photo,label]=images[page]||images.about;
 if(page==='news'){
  const hero=document.createElement('section');
  hero.className='phero';
  hero.innerHTML='<div class="wrap"><h1 class="display" data-i18n="nav.news"></h1></div>';
  document.querySelector('main').before(hero);
  const title=()=>hero.querySelector('h1').textContent=window.I18N[window.getLang()]?.['nav.news']||'News';
  title();document.addEventListener('langchange',title);
 }
 const hero=document.querySelector('.phero,.px-hero,body[data-page=legal]>section');
 if(!hero)return;
 hero.classList.add('cover');
 hero.style.setProperty('--scene','url("/design/'+photo+'.webp")');
 const tag=document.createElement('div');tag.className='chapter';tag.textContent=label;
 hero.querySelector('h1').before(tag);
 const next=hero.nextElementSibling;
 if(next){
  const go=document.createElement('a');go.className='down';go.textContent='↓';go.setAttribute('aria-label',label+' ↓');
  next.id||='content';go.href='#'+next.id;hero.querySelector('.wrap').append(go);
 }
 document.querySelectorAll('.cat-grid a').forEach((a,i)=>{
  const slug=a.getAttribute('href').split('.')[0],image=images[slug]?.[0]||'court';
  a.style.setProperty('--scene','url("/design/'+image+'.webp")');
  a.dataset.number=String(i+1).padStart(2,'0');
 });
 if(page==='about')import('./firm.js');
 if(page==='contact')import('./contact.js');
 if(page==='practice')import('./litigation.js');
 const scope=document.querySelector('.px-bento');
 if(scope){
  document.body.classList.add('practice-detail');
  scope.closest('section').id='scope';
  const scenes={
   'traffic-accident':['collision','rehab','inspection'],
   civil:['finance','apartments','paper'],criminal:['evidence','courtroom','listen'],
   divorce:['rings','parent','meeting'],administrative:['government','courtroom','paper'],
   'admin-appeal':['highway','city','government'],'industrial-accident':['construction','finance','rehab'],
   'visa-invitation':['airport','teamwork','meeting'],'immigration-overstay':['airport','visa','paper'],
   'investment-visa':['visa','finance','city']
  }[page];
  const photoEl=name=>{
   const img=new Image();img.alt='';img.loading='lazy';img.decoding='async';img.src='/design/'+name+'.webp';return img;
  };
  const features=Array.from(scope.querySelectorAll('.feat'));
  const notes=Array.from(scope.querySelectorAll('.px-note-tile'));
  // The insurance note belongs with damages and the settlement note with criminal defense.
  if(page==='traffic-accident')notes.reverse();
  features.forEach((feature,i)=>{
   const row=document.createElement('article'),figure=document.createElement('figure'),caption=document.createElement('figcaption');
   row.className='scope-story enter';
   caption.append(...notes[i].querySelectorAll('.nt-t,.nt-d'));
   figure.append(photoEl(scenes[i]),caption);
   const copy=document.createElement('div');copy.className='scope-copy';copy.dataset.index='0'+(i+1);
   copy.append(...feature.querySelectorAll('h3,.ac-sub,.desc,.px-cap,.px-tags'));
   row.append(figure,copy);scope.append(row);
   feature.remove();notes[i].remove();
  });
  const checklist=document.querySelector('.px-pains');
  checklist.parentElement.classList.add('check-layout');
  checklist.previousElementSibling.append(photoEl(scenes[2]));
  const experts=document.querySelector('.areas');
  experts.classList.add('expert-gallery');
  experts.querySelectorAll('.area').forEach((card,i)=>{
   const frame=document.createElement('div');frame.className='expert-photo';
   frame.append(photoEl(['listen',page==='criminal'?'paper':'evidence','consult'][i]));
   card.prepend(frame);
  });
  const end=document.createElement('section');end.className='detail-contact';
  const title=document.createElement('h2');title.dataset.i18n='contact.title';
  title.textContent=window.I18N[window.getLang()]?.['contact.title']||window.I18N.en['contact.title'];
  end.append(title,hero.querySelector('.px-cta').cloneNode(true));
  end.lastChild.classList.remove('reveal');
  document.querySelector('#site-foot').before(end);
 }
 const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
  if(isIntersecting){target.classList.add('arrived');observer.unobserve(target)}
 }),{threshold:0});
 document.querySelectorAll('.cat-item,.sec-head,.cinfo,.mapbox,.cta-band,.legal h2,.scope-story').forEach(el=>{
  el.classList.add('enter');observer.observe(el);
 });
 // A compact masthead leaves room for the article when opening a post.
 const compact=()=>hero.classList.toggle('compact',!!document.querySelector('.bd-post,.news-article,.bd-form-wrap'));
 compact();new MutationObserver(compact).observe(document.body,{childList:true,subtree:true});
})();
