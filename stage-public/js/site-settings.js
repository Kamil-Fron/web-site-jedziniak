
'use strict';
(async()=>{
 try{
 const r=await fetch('/api/site-settings',{credentials:'same-origin'});if(!r.ok)return;const s=await r.json();
 const q=x=>document.querySelector(x), set=(key,v)=>{for(const n of document.querySelectorAll(key))if(v)n.textContent=v};
 set('[data-viki-company]',s.companyName);set('[data-viki-contact]',s.contactName);set('[data-viki-location]',s.location);
 const slot=q('.hero-photo')?'home':q('script[data-category]')?.dataset.category;
 const cover=s.covers?.[slot],hero=q('.hero-photo img,.inside-hero figure img');
 if(cover&&hero){
  hero.removeAttribute('srcset');hero.src=cover.src;hero.alt=cover.alt;
  const caption=hero.parentElement.querySelector('figcaption');if(caption)caption.textContent=cover.alt;
 }
 if(s.availability&&q('.viki-contact-intro')){
  const note=document.createElement('p');note.textContent=s.availability;note.className='intro';q('.viki-contact-intro').append(note);
 }
 if(s.about&&q('[data-viki-about]')){
  const parts=s.about.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const elements=parts.map(x=>{const p=document.createElement('p');p.textContent=x;return p;});
  q('[data-viki-about]').replaceChildren(...elements);
 }
 if(s.serviceArea)for(const area of document.querySelectorAll('[data-viki-area]')){area.textContent='Obszar dojazdu: '+s.serviceArea;area.hidden=false}
 const list=q('[data-viki-links]');
 if(s.phone&&q('.hero-buttons')){
  const tel=document.createElement('a');tel.className='secondary';tel.href='tel:'+s.phone.replace(/[^+\d]/g,'');tel.textContent='Zadzwoń · '+s.phone;
  q('.hero-buttons').append(tel);
 }
 const entries=[[s.phone,s.phone?'tel:'+s.phone.replace(/[^+\d]/g,''):''],[s.email,s.email?'mailto:'+encodeURIComponent(s.email).replace(/%40/g,'@'):''],['Facebook',s.facebookUrl],['Opinie w Mapach Google',s.googleMapsUrl]];
 for(const [label,url] of entries){if(!url)continue;const a=document.createElement('a'),li=document.createElement('li');a.textContent=label;a.href=url;li.append(a);list.append(li)}
 const img=q('[data-viki-workshop]');
 if(img&&s.workshopPhoto){
  img.alt=s.workshopPhoto.alt;
  img.addEventListener('load',()=>{img.hidden=false;q('.viki-workshop-fallback').hidden=true;q('[data-viki-workshop-caption]').textContent='Pracownia VikiMeble';},{once:true});
  img.loading='eager';
  img.src='/api/workshop-photo?v='+encodeURIComponent(s.workshopPhoto.version);
 }
 }catch{/* Treści domyślne pozostają widoczne. */}
})();