(()=>{
 const key='viki.inspirations.1',saved={},selected=new Set();
 const draft=new Map(),draftKey='viki.inquiry.inspirations.1';
 const validId=id=>typeof id==='string'&&/^(?:f\d{1,15}|p[a-z0-9-]{1,100})$/.test(id);
 const copy=value=>({note:typeof value?.note==='string'?value.note.slice(0,300):'',like:typeof value?.like==='string'?value.like.slice(0,150):''});
 try{
  const entries=JSON.parse(sessionStorage.getItem(draftKey));
  if(Array.isArray(entries))for(const entry of entries.slice(0,30))if(Array.isArray(entry)&&validId(entry[0]))draft.set(entry[0],copy(entry[1]));
 }catch{}
 function persistDraft(){
  try{if(draft.size)sessionStorage.setItem(draftKey,JSON.stringify([...draft]));else sessionStorage.removeItem(draftKey)}catch{}
  window.dispatchEvent(new Event('viki-inquiry-inspirations'));
 }
 function attach(ids){
  const added=[];
  for(const id of ids)if(draft.size<30&&validId(id)&&!draft.has(id)){
   draft.set(id,copy(saved[id]));selected.delete(id);added.push(id);
  }
  if(added.length)persistDraft();
  return added;
 }
 function detach(id){if(draft.delete(id))persistDraft()}
 function clearDraft(){draft.clear();persistDraft()}
 const availableIds=()=>Object.keys(saved).filter(id=>!draft.has(id));
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
 const action=(title,fn)=>{const b=make('button',title);b.type='button';b.onclick=fn;return b};
 const image=a=>{const im=make('img');im.alt=a.alt;im.loading='lazy';im.decoding='async';im.src=a.src+'?size=small';return im};
 const idOf=a=>'f'+a.id,projectOf=a=>'p'+a.project.slug;
 const find=id=>rows?.find(a=>idOf(a)===id||a.project?.position===0&&projectOf(a)===id);
 const url=a=>'/galeria.html?'+new URLSearchParams({...a.project&&{realizacja:a.project.slug},foto:a.id});
 const ask=ids=>'/index.html?wybor='+ids.join(',')+'#contact';
 const collection=make('dialog',null,'v-collection');
 collection.id='viki-inspirations';
 collection.setAttribute('aria-label','Kolekcja inspiracji');
 let rows=null,pending,from,view,request=0;
 function read(){
  try{
   const data=JSON.parse(localStorage.getItem(key));
   for(const id of Object.keys(saved))delete saved[id];
   if(data&&typeof data==='object'&&!Array.isArray(data)){
    for(const [id,value] of Object.entries(data).slice(0,30)){
     if(!/^(?:f\d{1,12}|p[a-z0-9-]+)$/.test(id))continue;
     saved[id]={note:typeof value?.note==='string'?value.note:'',like:typeof value?.like==='string'?value.like:''};
    }
   }
  }catch{}
 }
 function syncButtons(){
  for(const id of selected)if(!saved[id])selected.delete(id);
  document.querySelectorAll('[data-save]').forEach(b=>b.setAttribute('aria-pressed',String(!!saved[b.dataset.save])));
 }
 function persist(){
  let ok=true;
  try{localStorage.setItem(key,JSON.stringify(saved))}catch{ok=false}
  syncButtons();window.dispatchEvent(new Event('viki-saved'));
  return ok;
 }
 function loadRows(){
  if(rows)return Promise.resolve(rows);
  if(!pending)pending=fetch('/api/gallery').then(r=>{
   if(!r.ok)throw Error('gallery');
   return r.json();
  }).then(value=>{
   if(!Array.isArray(value))throw Error('photos');
   rows=value;return rows;
  }).finally(()=>{pending=null});
  return pending;
 }
 function heart(id,label){
  const button=action(label,()=>{
   if(saved[id])delete saved[id];
   else if(Object.keys(saved).length<30){saved[id]={note:'',like:''};window.vikiEvent?.('Zapisanie',find(id)?.id)}
   else return alert('Możesz zachować do 30 inspiracji.');
   persist();
  });
  button.dataset.save=id;button.setAttribute('aria-pressed',String(!!saved[id]));
  return button;
 }
 async function share(path){
  const link=new URL(path,location.origin).href;window.vikiEvent?.('Udostępnienie');
  try{if(navigator.share)return await navigator.share({url:link,title:'VikiMeble'})}
  catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(link);alert('Skopiowano link.')}catch{prompt('Skopiuj link',link)}
 }
 function notes(id){
  const d=make('div',null,'fav-notes'),menu=make('details'),summary=make('summary'),note=make('textarea')
  const likes=new Set((saved[id].like||'').split(', ').filter(Boolean))
  const refresh=()=>summary.textContent=likes.size?[...likes].join(', '):'Wybierz elementy'
  const save=()=>{saved[id]={like:[...likes].join(', '),note:note.value};refresh();persist()}
  menu.append(summary)
  for(const name of ['Kolor frontów','Układ','Blat','Uchwyty','Oświetlenie','Przechowywanie','Sposób otwierania','Całość','Inne']){
   const l=make('label'),box=make('input')
   box.type='checkbox';box.checked=likes.has(name)
   box.onchange=()=>{if(box.checked)likes.add(name);else likes.delete(name);save()}
   l.append(box,name);menu.append(l)
  }
  refresh()
  note.maxLength=300;note.placeholder='Prywatna notatka';note.setAttribute('aria-label',note.placeholder);note.value=saved[id].note||''
  note.oninput=save
  d.append(make('p','Co Ci się podoba?'),menu,note)
  return d
 }
 let pressedOutside=false
 function outside(e){
  const r=collection.getBoundingClientRect()
  return e.target===collection&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)
 }
 collection.onpointerdown=e=>{pressedOutside=e.button===0&&outside(e)}
 collection.onclick=e=>{
  if(pressedOutside&&outside(e))collection.close()
  pressedOutside=false
 }
 function render(shared,error=false){
  const top=make('div',null,'fav-top'),folio=make('div',null,'fav-grid'),bottom=make('div',null,'fav-bottom')
  const close=action('Zamknij',()=>collection.close()),title=make('h2'),counter=make('span',null,'fav-count')
  close.setAttribute('aria-label','Zamknij')
  title.append(shared?'Udostępnione ':'Moje ',make('i','inspiracje'))
  collection.replaceChildren(top,folio,bottom)
  const ids=shared||availableIds();
  top.append(title,make('span',String(ids.length).padStart(2,'0')),close)
  collection.dataset.columns=Math.min(3,Math.max(1,ids.length))
  if(!rows&&ids.length){
   const status=make('p',error?'Nie udało się wczytać inspiracji.':'Wczytuję zapisane inspiracje…');status.setAttribute('role','status');
   folio.append(status);
   if(error)folio.append(action('Spróbuj ponownie',()=>open(shared,from)));
   bottom.hidden=true;
   if(!collection.open)collection.showModal();
   close.focus({preventScroll:true});return;
  }
  const usable=ids.filter(find);
  const inquire=action('',()=>{
   const chosen=usable.filter(id=>selected.has(id));
   const added=attach(chosen.length?chosen:usable);
   if(!added.length){render(null);return}
   collection.close();
   if(document.querySelector('.contact-form')){
    const target=new URL(location.href);target.hash='contact';
    history.replaceState(history.state,'',target.pathname+target.search+target.hash);
    document.querySelector('#contact')?.scrollIntoView();
   }else location.assign(ask(added));
  });
  inquire.className='cta';
  const syncInquiry=()=>{
   const n=usable.filter(id=>selected.has(id)).length
   counter.textContent=draft.size>=30?'Limit 30 inspiracji w zapytaniu':'Do zapytania: '+Math.min(30-draft.size,n||usable.length)+' z '+usable.length
   inquire.disabled=draft.size>=30;
   inquire.textContent=n?'Zapytaj o wybrane':'Zapytaj o zapisane'
  }
  syncInquiry();if(!shared&&usable.length)bottom.append(counter,inquire);
  if(!ids.length){
   const link=make('a','Zobacz realizacje');link.href='/galeria.html';
   folio.append(make('p',!shared&&draft.size?'Brak nowych inspiracji do dołączenia. Dodane pozycje są w formularzu.':'Zapisz zdjęcie sercem, aby wrócić do niego później.'),link);
  }
  for(const id of ids){
   const a=find(id),card=make('article');
   if(a){
    const link=make('a');link.append(make('small',(id.startsWith('p')?'Realizacja':/^zdjęcie przykładowe:/i.test(a.alt)?'Inspiracja':'Zdjęcie')+' / '+String(ids.indexOf(id)+1).padStart(2,'0')),make('span',id.startsWith('p')?a.project.title:a.alt.replace(/^zdjęcie przykładowe:\s*/i,'')));
    link.prepend(image(a,true));link.href=id.startsWith('p')?'/realizacje/'+a.project.slug:url(a);card.append(link);
    if(shared)card.append(heart(id,'Zapisz'));
    else{
     const check=make('input'),l=make('label',' Dołącz do zapytania');
     check.type='checkbox';check.checked=selected.has(id);check.onchange=()=>{check.checked?selected.add(id):selected.delete(id);syncInquiry()};
     l.prepend(check);card.append(notes(id),l);
    }
   }else card.append(make('p','Ta inspiracja jest niedostępna.'));
   if(!shared)card.append(action('Usuń',()=>{delete saved[id];selected.delete(id);persist();render(null)}));
   folio.append(card);
  }
  if(!shared&&ids.length){
   const extra=make('div',null,'v-collection-extra');
   if(usable.length)extra.append(action('Udostępnij bez notatek',()=>share('/galeria.html#kolekcja='+usable.join(','))));
   extra.append(action('Wyczyść',()=>{if(confirm('Wyczyścić album? Pozycje dołączone do zapytania pozostaną w formularzu.')){for(const id of Object.keys(saved))delete saved[id];selected.clear();persist();render(null)}}));bottom.prepend(extra);
  }
  bottom.hidden=!bottom.childElementCount;
  if(!collection.open)collection.showModal();
  close.focus({preventScroll:true});
 }
 function open(shared=null,trigger=document.activeElement){
  if(!collection.open){
   from=trigger;read();syncButtons();
   if(!collection.isConnected)document.body.append(collection);
  }
  view=shared;
  const token=++request;
  render(shared);
  if(!rows&&(shared?.length||availableIds().length))loadRows().then(()=>{
   if(collection.open&&request===token)render(view);
  },()=>{
   if(collection.open&&request===token)render(view,true);
  });
 }
 collection.onclose=()=>{request++;from?.focus({preventScroll:true});from=null};
 read();
 for(const event of ['pageshow','storage'])window.addEventListener(event,()=>{
  read();syncButtons();
  if(collection.open)open(view);
 });
 if(typeof collection.showModal==='function'){
  for(const anchor of document.querySelectorAll('.vm-heart')){
   anchor.setAttribute('aria-haspopup','dialog');
   anchor.setAttribute('aria-controls',collection.id);
   anchor.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
    e.preventDefault();open(null,anchor);
   });
  }
 }
 window.vikiInspirations={saved,notes,persist,share,open,loadRows,draft,attach,detach,clearDraft,availableIds};
})();
