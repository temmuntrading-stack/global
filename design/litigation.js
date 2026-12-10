const list=document.querySelector('.vlist');
const section=list.closest('section'),intro=list.previousElementSibling;
section.id='litigation';
const matters=[
 ['civil','civil.html'],['courtroom','criminal.html'],['government','administrative.html'],
 ['parent','divorce.html'],['meeting','contact.html#request']
];
const make=(tag,cls)=>{const el=document.createElement(tag);el.className=cls;return el};
const tr=key=>window.I18N[window.getLang()]?.[key]||window.I18N.en[key]||window.I18N.ko[key];
const visual=make('a','lit-visual'),caption=make('div','lit-caption'),index=make('span','lit-index'),title=make('strong','lit-name'),action=make('span','lit-action');
caption.append(index,title,action);visual.append(caption);
list.before(visual);
const rows=Array.from(list.children),links=[],photos=[];
let active=0;
function select(i){
 active=i;
 links.forEach((link,j)=>link.classList.toggle('selected',i===j));
 photos.forEach((photo,j)=>photo.classList.toggle('selected',i===j));
 title.textContent=links[i].querySelector('h3').textContent;
 index.textContent=String(i+1).padStart(2,'0')+' / 05';
 action.textContent=tr(i===4?'btn.consult':'common.more')+'  ↗';
 visual.href=links[i].href;
}
rows.forEach((row,i)=>{
 const [image,url]=matters[i],link=make('a','matter'),photo=new Image();
 photo.alt='';photo.loading='lazy';photo.src='/design/'+image+'.webp';
 visual.append(photo);photos.push(photo);
 link.href=url;link.append(photo.cloneNode(),...row.childNodes);
 const arrow=make('span','matter-arrow');arrow.setAttribute('aria-hidden','true');arrow.textContent='↗';link.append(arrow);
 if(i===4){
  const note=make('span','arbitration-link');note.dataset.i18n='btn.consult';note.textContent=tr('btn.consult');
  link.querySelector('h3').append(document.createTextNode(' '));
  link.querySelector('p').after(note);
 }
 row.replaceWith(link);links.push(link);
 link.addEventListener('pointerenter',()=>select(i));link.addEventListener('focus',()=>select(i));
});
intro.classList.add('lit-intro');
intro.querySelector('.txtlink').href='contact.html#request';
select(0);document.addEventListener('langchange',()=>select(active));
if(location.hash==='#litigation')section.scrollIntoView({behavior:'instant'});
