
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
  const section=q('#home-projects'),heading=q('#home-projects-title');
  const categories={kuchnia:'Kuchnie',sypialnia:'Szafy i garderoby',salon:'Salon',lazienka:'Łazienki',inne:'Inne zabudowy'};
  const create=(tag,cls,text)=>{const x=document.createElement(tag);x.className=cls;if(text)x.textContent=text;return x};
  const cards=s.homeProjects.filter(p=>/^[a-z0-9-]+$/.test(p.slug||'')).slice(0,3);
  const album=window.vikiInspirations;
  const feedback=create('p','project-saved-status');feedback.setAttribute('role','status');
  for(const p of cards){
   const article=create('article','home-work'),link=create('a','home-project-card'),img=create('img',''),copy=create('div','home-copy');
   const demo=p.slug.startsWith('demo-v2-');
   link.href='/realizacje/'+p.slug;
   img.alt='';img.loading='lazy';img.decoding='async';img.width=480;img.height=300;
   img.sizes='auto, (max-width:760px) 90vw, '+(cards.length===1?'55vw':cards.length===2?'45vw':'34vw');
   img.srcset=p.src+' 480w, '+p.src.split('?')[0]+' 1600w';img.src=p.src;
   const photo=create('div','home-work-image');photo.append(img);
   if(demo)photo.append(create('span','work-demo','DEMO'));
   const total=p.photoCount;
   const amount=total&&album?.photoCount?.(total);
   copy.append(create('span','work-meta',(categories[p.category]||'Realizacja')+(amount?' · '+amount:'')),create('h3','',p.title));
   if(p.summary)copy.append(create('p','home-summary',p.summary));
   const arrow=create('span','home-work-arrow','↗');arrow.setAttribute('aria-hidden','true');
   copy.append(arrow);
   link.append(photo,copy);article.append(link);
   if(album?.saveButton)article.append(album.saveButton('p'+p.slug,{title:p.title,feedback}));
   projectGrid.append(article);
  }
  if(cards.length){
   heading.replaceChildren('Wybrane ',create('i','','realizacje'));
   section.append(feedback);
  }else if(document.body.classList.contains('vm-home-live')){
   // No opt-in from the editor: offer the gallery without featuring an unselected project.
   section.classList.add('home-portfolio-link');
   heading.replaceChildren('Realizacje ',create('i','','pracowni'));
   section.querySelector('.kicker').textContent='Galeria';
   heading.after(create('p','home-gallery-hint','Zapisz ulubione zdjęcia i dołącz je do zapytania.'));
   projectGrid.hidden=true;
  }
  if(cards.length||section.classList.contains('home-portfolio-link'))section.hidden=false;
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
