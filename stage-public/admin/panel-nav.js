'use strict';
{
 const nav=document.querySelector('.switch'), toggle=nav.querySelector('.switch-more'), menu=nav.querySelector('.switch-extra');
 const narrow=matchMedia('(max-width:620px)');
 const set=(on,focus=false)=>{toggle.setAttribute('aria-expanded',String(on));if(focus)toggle.focus()};
 toggle.addEventListener('click',()=>set(toggle.getAttribute('aria-expanded')!=='true'));
 nav.addEventListener('keydown',e=>{if(e.key==='Escape'&&narrow.matches&&toggle.getAttribute('aria-expanded')==='true'){e.preventDefault();set(false,true)}});
 document.addEventListener('click',e=>{if(!nav.contains(e.target))set(false)});
 nav.addEventListener('click',e=>{if(e.target.closest('a'))set(false,narrow.matches&&menu.contains(e.target))});
 const sync=()=>{set(false);if(menu.querySelector('[aria-current]'))toggle.setAttribute('data-current','true');else toggle.removeAttribute('data-current')};
 window.addEventListener('hashchange',sync);narrow.addEventListener('change',sync);sync();
}
