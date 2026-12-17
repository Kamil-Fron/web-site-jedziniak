document.querySelectorAll('.small-nav a').forEach(x=>x.addEventListener('click',()=>x.closest('details').open=false));document.querySelectorAll('[data-mobile-contact]').forEach(x=>{x.href=document.querySelector('.studio-nav > a.cta')?.href||'/index.html#contact'});document.addEventListener('keydown',e=>{if(e.key==='Escape'){const d=document.querySelector('.small-nav[open]');if(d){d.open=false;d.querySelector('summary').focus()}}});
for(const img of document.querySelectorAll('.hero-photo img,.inside-hero figure img,.category-card__media img')){
 const check=()=>img.parentElement?.classList.toggle('unavailable',!img.naturalWidth);
 img.addEventListener('error',check);img.addEventListener('load',check);if(img.complete)check();
}

window.vikiEvent=(event,photo)=>{
 if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return;
 fetch('/api/activity',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({event,photo})}).catch(()=>{});
};
document.addEventListener('click',e=>{if(e.target.closest('a[href^="tel:"]'))window.vikiEvent('Telefon')});
document.querySelector('.contact-form')?.addEventListener('input',()=>window.vikiEvent('Formularz'),{once:true});

