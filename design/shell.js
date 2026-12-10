(()=>{
const $=s=>document.querySelector(s);
const drawer=$('.drawer'),burger=$('#burger');
drawer.prepend($('.head-search'));drawer.insertBefore($('.login-btn'),$('.drawer-foot'));
const book=document.createElement('a');book.className='book';book.href='contact.html';book.innerHTML='<span data-i18n="home.qa1.t"></span> ↗';burger.before(book);
drawer.id='all-menu';burger.setAttribute('aria-controls',drawer.id);
function menuState(){const on=document.body.classList.contains('menu-open');burger.setAttribute('aria-expanded',String(on));drawer.inert=!on;document.querySelectorAll('body>main,body>section').forEach(el=>el.inert=on);$('#site-foot').inert=on;}
new MutationObserver(menuState).observe(document.body,{attributes:true,attributeFilter:['class']});menuState();
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.body.classList.contains('menu-open')){document.body.classList.remove('menu-open');burger.focus()}$('#lang').classList.remove('open')}});

function label(){book.firstChild.textContent=window.I18N[window.getLang()]?.['home.qa1.t']||window.I18N.en['home.qa1.t']}
label();document.addEventListener('langchange',label);
})();