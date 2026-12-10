// Keep the original translated nodes and the firm's published portraits.
const $=s=>document.querySelector(s);
const make=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text)el.textContent=text;return el};
const tr=k=>window.I18N[window.getLang()]?.[k]||window.I18N.en[k]||window.I18N.ko[k];
const translated=(tag,key)=>{const el=make(tag,'',tr(key));el.dataset.i18n=key;return el};
const sections=[
 ['greeting','greet.eyebrow','MESSAGE'],['philosophy','about.mission.eyebrow','PHILOSOPHY'],
 ['principles','about.values.eyebrow','OUR PRINCIPLES'],['people','about.team.eyebrow','OUR PEOPLE'],
 ['network','about.reach.eyebrow','GLOBAL NETWORK']
];
const nav=make('nav','firm-nav');nav.setAttribute('aria-label','Our firm');
for(const [id,key,label] of sections){
 const eyebrow=$('[data-i18n="'+key+'"]'),section=eyebrow.closest('section');
 section.id=id;
 const link=translated('a',key);link.href='#'+id;nav.append(link);
 eyebrow.before(make('span','firm-label',label));
}
$('.cover').after(nav);$('.cover .down').href='#greeting';
$('.cta-band').closest('section').id='connect';
const portrait=$('.greet-photo'),bio=make('div','portrait-bio');
bio.append(translated('span','greet.sign'),translated('strong','greet.name'));
portrait.append(bio);
const principles=$('#principles .hslider'),list=make('div','principle-list');
['paper','courtroom','city','consult'].forEach((name,i)=>{
 const item=principles.children[0];item.style.setProperty('--photo','url(/design/'+name+'.webp)');
 list.append(item);
});
$('#principles .hslider-wrap').replaceWith(list);
$('#principles .eyebrow').replaceWith(translated('h2','about.values.eyebrow'));
const gallery=make('div','firm-gallery wrap'),viewer=make('dialog','firm-viewer');
const originals=Array.from(document.querySelectorAll('.atty-card:not([aria-hidden]) image-slot'),slot=>slot.getAttribute('src'));
const descriptions=['시상식 연단','수상 기념 촬영','업무 협약식','사건 기록과 변호사','사무소 상담 현장'];
const english=['Awards ceremony','Award presentation','Cooperation agreement','Attorney and case files','Office consultation'];
const button=(symbol,action)=>{const b=make('button','',symbol);b.type='button';b.onclick=action;return b};
let current=0;
const full=new Image(),count=make('span','gallery-count'),close=button('×',()=>viewer.close()),prev=button('←',()=>show(current-1)),next=button('→',()=>show(current+1));
function show(i){
 current=(i+originals.length)%originals.length;
 full.src=originals[current];full.alt=gallery.children[current].querySelector('img').alt;
 count.textContent=(current+1)+' / '+originals.length;
 if(!viewer.open)viewer.showModal();
}
viewer.append(close,full,prev,count,next);document.body.append(viewer);
viewer.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')prev.click();if(e.key==='ArrowRight')next.click()});
viewer.onclick=e=>{
 const r=viewer.getBoundingClientRect();
 if(e.target===viewer&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))viewer.close();
};
originals.forEach((src,i)=>{
 const tile=button('',()=>show(i)),img=new Image();img.loading='lazy';
 img.onerror=()=>{img.onerror=null;img.src=src};
 img.src='/design/team-'+(i+1)+'.webp';
 const zoom=make('span','zoom','＋');zoom.setAttribute('aria-hidden','true');tile.append(img,zoom);gallery.append(tile);
});
$('.atty-marquee').replaceWith(gallery);
const languages=$('#network .hero-langs'),options=make('div','firm-languages');
for(const l of window.LANGS){
 const link=make('a','',l.label);link.lang=l.code;link.hreflang=l.code;link.href='?lang='+l.code+'#network';
 const flag=$('.lang-opt[data-lang="'+l.code+'"] img')?.cloneNode(true);
 if(flag){flag.alt='';link.prepend(flag)}
 options.append(link);
}
const languageHeading=make('strong','language-heading');
languages.querySelector('.flags').replaceWith(languageHeading,options);
function labels(){
 const ko=window.getLang()==='ko';
 languageHeading.textContent=ko?'홈페이지 언어 선택':'Website language';
 Array.from(gallery.children).forEach((b,i)=>b.querySelector('img').alt=(ko?descriptions:english)[i]);
 [close,prev,next].forEach((b,i)=>b.setAttribute('aria-label',(ko?['닫기','이전 사진','다음 사진']:['Close','Previous photo','Next photo'])[i]));
 viewer.setAttribute('aria-label',tr('about.team.eyebrow'));
 for(const link of options.children)link.setAttribute('aria-current',link.lang===window.getLang()?'true':'false');
}
labels();document.addEventListener('langchange',labels);
const globe=make('div','firm-globe');globe.setAttribute('aria-hidden','true');
globe.innerHTML='<svg viewBox="0 0 500 500" fill="none" stroke="currentColor"><circle cx="250" cy="250" r="194"/><g transform="rotate(-24 250 250)">'+
 [22,68,110,144,171,188].map(r=>'<ellipse cx="250" cy="250" rx="'+r+'" ry="194"/>').join('')+
 [-160,-120,-80,-40,0,40,80,120,160].map(y=>{const x=Math.sqrt(194**2-y**2);return '<path d="M'+(250-x)+' '+(250+y)+'h'+2*x+'"/>'}).join('')+
 '</g><ellipse cx="250" cy="250" rx="258" ry="77" transform="rotate(-34 250 250)" stroke="#fff" opacity=".65"/><path d="M331 169Q220 37 96 205M331 169Q201 157 202 350M331 169Q439 190 391 333" stroke="#ff646d" stroke-width="2"/><g fill="#fff"><circle cx="96" cy="205" r="4"/><circle cx="202" cy="350" r="4"/><circle cx="391" cy="333" r="4"/></g><circle cx="331" cy="169" r="8" fill="#ed2434"/><circle class="signal" cx="331" cy="169" r="16" stroke="#ff616a"/><text x="348" y="164" fill="white" stroke="none" font-size="16" font-family="Arial">SEOUL</text></svg>';
$('#network>.wrap').append(globe);
if(sections.some(([id])=>location.hash==='#'+id))document.getElementById(location.hash.slice(1)).scrollIntoView({behavior:'instant'});
