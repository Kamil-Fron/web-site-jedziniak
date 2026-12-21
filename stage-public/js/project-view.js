(()=>{
 const button=document.querySelector('[data-save-project]'),feedback=document.querySelector('[data-project-feedback]');
 const album=window.vikiInspirations;
 if(button&&album?.saveButton){
  album.saveButton(button.dataset.saveProject,{button,label:'Zapisz inspirację',active:'Zapisana inspiracja',feedback});
  button.hidden=false;
 }
 const photos=[...document.querySelectorAll('[data-project-image]')];
 if(!photos.length||!('HTMLDialogElement' in window))return;
 const dlg=document.createElement('dialog');dlg.className='studio-lightbox project-viewer';dlg.setAttribute('aria-label','Zdjęcia realizacji');
 dlg.innerHTML='<div class="studio-lightbox-controls"><button type="button" data-prev aria-label="Poprzednie zdjęcie">←</button><button type="button" data-next aria-label="Następne zdjęcie">→</button><button type="button" data-close>Zamknij</button></div><div class="v-frame"><img alt=""></div><p class="project-photo-count" aria-live="polite"></p>';
 const actions=document.createElement('div'),response=document.createElement('p');
 actions.className='v-primary v-actions';response.className='work-notice';response.setAttribute('role','status');
 dlg.append(actions);document.body.append(dlg);
 const prev=dlg.querySelector('[data-prev]'),next=dlg.querySelector('[data-next]'),close=dlg.querySelector('[data-close]'),img=dlg.querySelector('img');
 prev.hidden=next.hidden=photos.length===1;
 let pos=0,from;
 const frame=dlg.querySelector('.v-frame'),state=document.createElement('div')
 state.setAttribute('role','status')
 frame.after(state)
 const details=a=>JSON.parse(a.dataset.pins||'[]')
 if(window.vikiPins)for(const a of photos){
  const points=details(a)
  if(!points.length)continue
  const host=document.createElement('div')
  host.className='detail-photo'
  a.before(host);host.append(a)
  window.vikiPins(host,a.querySelector('img'),points)
 }
 const display=window.vikiFrame?.(dlg,photos,show);
 function show(i){
  pos=(i+photos.length)%photos.length;const a=photos[pos];
  if(album?.saveButton){
   const id='f'+a.dataset.photoId;
   const ask=document.createElement('a');ask.href='/index.html?wybor='+id+'#contact';ask.textContent='Zapytaj o podobne meble';
   const focused=actions.contains(document.activeElement)?document.activeElement.tagName:null;
   response.textContent='';
   actions.replaceChildren(album.saveButton(id,{label:'Zapisz zdjęcie',feedback:response}),ask,response);
   if(focused)actions.querySelector(focused)?.focus({preventScroll:true});
  }
  display?.(pos,photos.length,document.querySelector('main h1').textContent,document.querySelector('.day-frame small')?.textContent);
  const alt=a.querySelector('img').alt
  if(window.vikiLoadPhoto)window.vikiLoadPhoto(frame,a.href,alt,details(a),state,()=>show(pos))
  else{img.alt=alt;img.src=a.href}
  dlg.querySelector('.project-photo-count').textContent=(pos+1)+' z '+photos.length;
 }
 photos.forEach((a,i)=>a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;e.preventDefault();from=a;show(i);if(!dlg.open)dlg.showModal();close.focus()}));
 close.onclick=()=>dlg.close();prev.onclick=()=>show(pos-1);next.onclick=()=>show(pos+1);
 dlg.onclose=()=>{
  if(!dlg.open&&document.activeElement===document.body)from?.focus({preventScroll:true});
 };
 dlg.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(pos+(e.key==='ArrowLeft'?-1:1))}});
 let start;
 frame.ontouchstart=e=>start=e.touches.length===1?e.touches[0]:null;
 frame.ontouchend=e=>{if(!start||frame.classList.contains('zoom'))return;const t=e.changedTouches[0],x=t.clientX-start.clientX;if(Math.abs(x)>Math.max(45,Math.abs(t.clientY-start.clientY)*1.5))show(pos+(x<0?1:-1));start=null};
})();
