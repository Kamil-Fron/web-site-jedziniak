(()=>{
 const key='viki.inspirations.1',saved={};
 const draft=new Map(),draftKey='viki.inquiry.inspirations.1';
 const validId=id=>typeof id==='string'&&/^(?:f\d{1,15}|p[a-z0-9-]{1,100})$/.test(id);
 const copy=value=>({like:typeof value?.like==='string'?value.like.slice(0,150):'',requestNote:typeof value?.requestNote==='string'?value.requestNote.slice(0,300):''});
 function restoreDraft(){
  try{
   const entries=JSON.parse(sessionStorage.getItem(draftKey));
   draft.clear();
   if(Array.isArray(entries))for(const entry of entries.slice(0,30))if(Array.isArray(entry)&&validId(entry[0]))draft.set(entry[0],copy(entry[1]));
  }catch{}
 }
 restoreDraft();
 function persistDraft(){
  try{if(draft.size)sessionStorage.setItem(draftKey,JSON.stringify([...draft]));else sessionStorage.removeItem(draftKey)}catch{}
  window.dispatchEvent(new Event('viki-inquiry-inspirations'));
 }
 function attach(ids){
  const added=[];
  for(const id of ids)if(draft.size<30&&validId(id)&&!draft.has(id)){
   draft.set(id,copy(saved[id]));added.push(id);
  }
  if(added.length)persistDraft();
  return added;
 }
 function editDraft(id,value){
  if(!draft.has(id))return;
  const next=copy(value);
  draft.set(id,next);
  read();
  if(saved[id]&&saved[id].requestNote!==next.requestNote){
   saved[id]={...saved[id],requestNote:next.requestNote};
   persist();
  }
  persistDraft();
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
     saved[id]={note:typeof value?.note==='string'?value.note:'',like:typeof value?.like==='string'?value.like:'',requestNote:typeof value?.requestNote==='string'?value.requestNote:''};
    }
   }
  }catch{}
 }
 function syncSave(b){
  const on=!!saved[b.dataset.save];
  b.setAttribute('aria-pressed',String(on));
  const label=b.querySelector('[data-favorite-label]');
  if(label)label.textContent=on?label.dataset.saved:label.dataset.favoriteLabel;
 }
 function syncButtons(){document.querySelectorAll('[data-save]').forEach(syncSave)}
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
 // All public save controls use the same album and preserve its notes across pages.
 function saveButton(id,{button=make('button'),label='',active='Zapisano',title='',feedback,icon=true,onChange}={}){
  button.type='button';button.dataset.save=id;button.replaceChildren();
  if(icon)button.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 21 3.8 13C-3 5.4 7 0 12 7c5-7 15-1.6 8.2 6Z"/></svg>';
  if(label){
   const text=make('span',label);
   text.dataset.favoriteLabel=label;text.dataset.saved=active;button.append(text);
  }else{
   button.setAttribute('aria-label','Zapisz w inspiracjach: '+title);
   button.title='Zapisz w inspiracjach';
  }
  const notify=message=>{if(feedback){feedback.removeAttribute('data-success');feedback.textContent=message}else if(message)alert(message)};
  button.onclick=()=>{
   const before=saved[id];
   if(before)delete saved[id];
   else if(Object.keys(saved).length<30)saved[id]={note:'',like:''};
   else return notify('Możesz zachować do 30 inspiracji.');
   if(!persist()){
    if(before)saved[id]=before;else delete saved[id];
    syncButtons();window.dispatchEvent(new Event('viki-saved'));
    return notify('Nie udało się zapisać zmian na tym urządzeniu.');
   }
   if(!before)window.vikiEvent?.('Zapisanie',find(id)?.id);
   if(feedback){
    feedback.setAttribute('data-success','');
    feedback.textContent=before?'Usunięto z inspiracji.':'Zapisano w „Moich inspiracjach”.';
   }
   onChange?.();
  };
  syncSave(button);
  return button;
 }
 async function share(path){
  const link=new URL(path,location.origin).href;window.vikiEvent?.('Udostępnienie');
  try{if(navigator.share)return await navigator.share({url:link,title:'VikiMeble'})}
  catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(link);alert('Skopiowano link.')}catch{prompt('Skopiuj link',link)}
 }
 function preferencePicker(value,change){
  const group=make('div',null,'inspiration-preferences');
  const likes=new Set((value||'').split(', ').filter(Boolean));
  for(const name of ['Kolor frontów','Układ','Blat','Uchwyty','Oświetlenie','Przechowywanie','Sposób otwierania','Całość','Inne']){
   const label=make('label'),check=make('input');
   check.type='checkbox';check.checked=likes.has(name);
   check.onchange=()=>{if(check.checked)likes.add(name);else likes.delete(name);change([...likes].join(', '))};
   label.append(check,name);group.append(label);
  }
  return group;
 }
 function notes(id,showDetails=true){
  const d=make('div',null,'fav-notes'),label=make('label','Co Ci się podoba?'),note=make('textarea');
  const save=()=>{saved[id]={...saved[id],requestNote:note.value};persist()};
  note.maxLength=300;note.placeholder='Np. układ szafek, kolor blatu, uchwyty';
  note.setAttribute('aria-label','Notatka do zapytania');note.value=saved[id].requestNote||'';
  if(showDetails){
   const menu=make('details'),summary=make('summary',saved[id].like||'Wybierz elementy');
   const options=preferencePicker(saved[id].like,value=>{saved[id]={...saved[id],like:value};summary.textContent=value||'Wybierz elementy';persist()});
   options.setAttribute('role','group');options.setAttribute('aria-label','Co Ci się podoba?');
   menu.append(summary,options);d.append(menu);
  }
  label.append(note);d.append(label,make('p','Notatka dołączy się razem z inspiracją, gdy wybierzesz „Zapytaj o zapisane”.'));
  const legacy=saved[id].note;
  if(legacy&&!note.value){
   const use=action('Użyj wcześniejszej prywatnej notatki',()=>{
    note.value=legacy.slice(0,300);save();use.remove();note.focus();
   });
   d.append(use);
  }
  note.oninput=save;
  return d;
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
   const added=attach(usable);
   if(!added.length){render(null);return}
   collection.close();
   if(document.querySelector('.contact-form')){
    const target=new URL(location.href);target.hash='contact';
    history.replaceState(history.state,'',target.pathname+target.search+target.hash);
    document.querySelector('#contact')?.scrollIntoView();
   }else location.assign(ask(added));
  });
  inquire.className='cta';
  counter.textContent=draft.size>=30?'Limit 30 inspiracji w zapytaniu':'Do zapytania: '+Math.min(30-draft.size,usable.length)+' z '+usable.length;
  inquire.textContent='Zapytaj o zapisane';
  inquire.disabled=draft.size>=30;
  if(!shared&&usable.length)bottom.append(counter,inquire);
  if(!ids.length){
   const link=make('a','Zobacz realizacje');link.href='/galeria.html';
   folio.append(make('p',!shared&&draft.size?'Brak nowych inspiracji do dołączenia. Dodane pozycje są w formularzu.':'Zapisz zdjęcie sercem, aby wrócić do niego później.'),link);
  }
  for(const id of ids){
   const a=find(id),card=make('article');
   if(a){
    const kind=a.project?.slug.startsWith('demo-v2-')?'DEMO':id.startsWith('p')?'Realizacja':/^zdjęcie przykładowe:/i.test(a.alt)?'Inspiracja':'Zdjęcie';
    const link=make('a');link.append(make('small',kind+' / '+String(ids.indexOf(id)+1).padStart(2,'0')),make('span',id.startsWith('p')?a.project.title:a.alt.replace(/^zdjęcie przykładowe:\s*/i,'')));
    link.prepend(image(a,true));link.href=id.startsWith('p')?'/realizacje/'+a.project.slug:url(a);card.append(link);
    if(shared)card.append(saveButton(id,{label:'Zapisz',icon:false}));
    else card.append(notes(id,false));
   }else card.append(make('p','Ta inspiracja jest niedostępna.'));
   if(!shared)card.append(action('Usuń',()=>{delete saved[id];persist();render(null)}));
   folio.append(card);
  }
  if(!shared&&ids.length){
   const extra=make('div',null,'v-collection-extra');
   if(usable.length)extra.append(action('Udostępnij bez notatek',()=>share('/galeria.html#kolekcja='+usable.join(','))));
   extra.append(action('Wyczyść',()=>{if(confirm('Wyczyścić album? Pozycje dołączone do zapytania pozostaną w formularzu.')){for(const id of Object.keys(saved))delete saved[id];persist();render(null)}}));bottom.prepend(extra);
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
 const favoriteShortcut=document.querySelector('#inquiry-saved');
 if(favoriteShortcut&&typeof collection.showModal==='function'){
  const syncShortcut=()=>{
   const count=availableIds().length;
   favoriteShortcut.hidden=!count;
   favoriteShortcut.textContent='Zobacz zapisane inspiracje ('+count+')';
  };
  favoriteShortcut.onclick=()=>open(null,favoriteShortcut);
  for(const event of ['viki-saved','viki-inquiry-inspirations','storage','pageshow'])addEventListener(event,syncShortcut);
  syncShortcut();
 }
 const plural=new Intl.PluralRules('pl');
 function photoCount(n){
  const form=plural.select(n);
  return n+' '+(form==='one'?'zdjęcie':form==='few'?'zdjęcia':'zdjęć');
 }
 window.vikiInspirations={photoCount,saved,notes,persist,share,open,loadRows,saveButton,draft,attach,editDraft,detach,clearDraft,restoreDraft,availableIds};
})();
