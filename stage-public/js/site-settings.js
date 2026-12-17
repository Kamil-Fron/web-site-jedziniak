
'use strict';
(async()=>{
 try{
 const r=await fetch(document.getElementById('home-projects')?'/api/site-settings?view=home':'/api/site-settings',{credentials:'same-origin'});if(!r.ok)return;const s=await r.json();
 const q=x=>document.querySelector(x), set=(key,v)=>{for(const n of document.querySelectorAll(key))if(v)n.textContent=v};
 set('[data-viki-company]',s.companyName);set('[data-viki-contact]',s.contactName);set('[data-viki-location]',s.location);
 const slot=q('.hero-photo')?'home':q('script[data-category]')?.dataset.category;
 const cover=s.covers?.[slot],hero=q('.hero-photo img,.inside-hero figure img');
 if(cover&&hero){
  hero.removeAttribute('srcset');hero.src=cover.src;hero.alt=cover.alt;
  const caption=hero.parentElement.querySelector('figcaption');
  if(caption){
   if(slot==='home'&&/^[a-z0-9-]+$/.test(cover.slug||'')){
    const link=document.createElement('a');link.href='/realizacje/'+cover.slug;link.textContent=cover.title||cover.alt;caption.replaceChildren(link);
   }else caption.textContent=cover.title||cover.alt;
  }
 }
 const projectGrid=q('#home-project-grid');
 if(projectGrid&&Array.isArray(s.homeProjects)){
  for(const p of s.homeProjects.slice(0,3)){
   if(!/^[a-z0-9-]+$/.test(p.slug||''))continue;
   const a=document.createElement('a'),img=document.createElement('img'),copy=document.createElement('div'),title=document.createElement('h3');
   a.className='home-project-card';a.href='/realizacje/'+p.slug;
   img.alt=p.alt||'';img.loading='lazy';img.src=p.src;img.width=480;img.height=300;
   title.textContent=p.title;copy.append(title);
   if(p.summary){const summary=document.createElement('p');summary.textContent=p.summary;copy.append(summary);}
   const more=document.createElement('span');more.className='text-link';more.textContent='Zobacz realizację';copy.append(more);
   a.append(img,copy);projectGrid.append(a);
  }
  if(projectGrid.childElementCount)q('#home-projects').hidden=false;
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
 const digits=String(s.phone||'').replace(/[^+\d]/g,'');
 if(/^\+?\d{7,15}$/.test(digits))for(const tel of document.querySelectorAll('[data-viki-call]')){
  tel.href='tel:'+digits;tel.textContent='Zadzwoń · '+s.phone;tel.hidden=false;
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