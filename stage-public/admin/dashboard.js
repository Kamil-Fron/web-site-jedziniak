'use strict';
const q=(s,x=document)=>x.querySelector(s);
const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;if(cls)a.className=cls;return a};
const isInspiration=item=>!item.project&&/^zdjęcie przykładowe:/i.test(item.alt);
const cats={kuchnia:'Kuchnie',sypialnia:'Szafy i garderoby',salon:'Salon',lazienka:'Łazienki',inne:'Inne zabudowy'};
const feed=q('#feedback'), filter=q('#gallery-filter'), form=q('#upload-form'), input=form.elements.images, preview=q('#preview');
let photos=[],previews=[],galleryLoading=0,galleryLoaded=false;
const flash=(message,error=false)=>{feed.dataset.kind=error?'error':'ok';feed.textContent=message};
const button=(txt,cls)=>{const b=el('button',txt,cls);b.type='button';return b};
const busy=async(b,f)=>{b.disabled=true;try{await f()}catch(e){if(!e.session)flash(e.message||'Operacja się nie powiodła.',true)}finally{b.disabled=false}};
let sessionEvents,leavingPanel=false,checkingSession=false;
try{
 sessionEvents=new BroadcastChannel('viki.panel.session');
 sessionEvents.onmessage=event=>{if(event.data==='logout')leavePanel()};
}catch{} // A returning tab also checks the session directly.
function leavePanel(notify=false){
 if(leavingPanel)return;
 leavingPanel=true;
 document.documentElement.hidden=true;
 try{sessionStorage.removeItem('viki.upload');sessionStorage.removeItem('viki.form')}catch{}
 if(notify)sessionEvents?.postMessage('logout');
 location.replace('/login');
}
async function checkSession(){
 if(document.hidden||checkingSession||leavingPanel)return;
 checkingSession=true;
 try{await api('/api/session/keep-alive',{cache:'no-store'})}
 catch{} // Only a confirmed 401 ends the session. A network failure must keep the draft.
 finally{checkingSession=false}
}
window.addEventListener('focus',checkSession);
document.addEventListener('visibilitychange',checkSession);
window.addEventListener('online',checkSession);
async function api(url,options={}){
 let response;
 try{response=await fetch(url,{credentials:'same-origin',...options})}catch{throw Object.assign(Error('Brak połączenia. Spróbuj ponownie.'),{network:true,outcome:'uncertain'})}
 if(response.status===401){leavePanel();throw Object.assign(Error('Sesja wygasła.'),{session:true})}
 const json=await response.json().catch(()=>null);
 if(!response.ok)throw Object.assign(Error(json?.errors?.join(' ')||json?.error||(response.status===429?'Za dużo prób. Spróbuj później.':'Operacja się nie powiodła. Spróbuj ponownie.')),{status:response.status,outcome:json?.outcome,historySaved:json?.historySaved,requestId:json?.requestId,firstAt:json?.firstAt,expiresAt:json?.expiresAt,inProgress:!!json?.inProgress,blocked:!!json?.blocked,expired:!!json?.expired,retryWithOriginalKey:!!json?.retryWithOriginalKey});
 return json;
}
const send=(url,method,body)=>api(url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const safeArray=x=>Array.isArray(x)?x:[];
const shortLine=(value,n=90)=>{const s=String(value||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s};
const checkDelete=(what)=>window.confirm('Usunąć '+what+'? Tej czynności nie można cofnąć.');
const tabNames=['pulpit','publikacje','statystyki','galeria','opinie','zgloszenia','ustawienia'];
let panelReady;
const loaders={pulpit:overview,publikacje:publications,statystyki:report,galeria:()=>{void loadFacebookTarget();return loadGallery()},opinie:loadReviews,zgloszenia:loadInbox,ustawienia:loadSettings};
function openPanel(){
 const hash=location.hash.slice(1), id=tabNames.includes(hash)?hash:'pulpit';
 tabNames.forEach(k=>{q('#'+k).hidden=k!==id;const a=q('.switch a[href="#'+k+'"]');if(k===id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
 if(id!=='zgloszenia')calendarDraft=null;
 if(id!=='galeria')showGalleryAuthor(false);
 updateGuide(id);
 flash('');panelReady=loaders[id]().catch(e=>{if(!e.session)flash(e.message,true)});
}
window.addEventListener('hashchange',openPanel);
q('#logout').onclick=e=>busy(e.currentTarget,async()=>{await api('/api/logout',{method:'POST'});leavePanel(true)});
Object.entries(cats).forEach(([key,label])=>filter.add(new Option(label,key)));
const galleryIcons={
 rotate:'M4 10a8 8 0 1 1 1 7M4 4v6h6',left:'M11 6l-6 6 6 6M5 12h14',right:'M13 6l6 6-6 6M19 12H5',
 plus:'M12 5v14M5 12h14',search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
 external:'M14 4h6v6M20 4l-9 9M9 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
 text:'M4 5h16M4 10h16M4 15h11M4 20h8',screen:'M3 4h18v13H3zM12 17v4M8 21h8M10 8l4 2.5-4 2.5z',
 check:'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M8 12l3 3 5-6',
 edit:'M16 4l4 4M4 20l5-1L21 7a1 1 0 0 0 0-1l-3-3a1 1 0 0 0-1 0L5 15z',
 clear:'M6 6l12 12M6 18L18 6', up:'M6 11l6-6 6 6M12 5v14',down:'M6 13l6 6 6-6M12 19V5',
 trash:'M3 6h18M6 6l1 14h10l1-14M9 6V3h6v3M10 10v6m4-6v6',
 draft:'M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3M12 14v2',
 public:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 inspiration:'M10 3l2 7 7 2-7 2-2 7-2-7-6-2 6-2zM19 3v5M16.5 5.5h5'
};
function galleryIcon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','portfolio-icon');svg.setAttribute('aria-hidden','true');
 path.setAttribute('d',galleryIcons[name]);svg.append(path);return svg;
}
for(const control of q('#galeria').querySelectorAll('[data-icon]'))control.prepend(galleryIcon(control.dataset.icon));
const gallerySearch=q('#gallery-search'),clearGallery=q('#clear-gallery');
filter.onchange=gallerySearch.oninput=()=>renderGallery();
clearGallery.onclick=()=>{
 filter.value='';gallerySearch.value='';q('#trash').checked=false;
 setPortfolioView('all');renderGallery();gallerySearch.focus();
};
const portfolioTabs=[...document.querySelectorAll('[data-portfolio-view]')];
let portfolioView='all',portfolioEntries=[],projectGroups=new Map();
function setPortfolioView(view){
 portfolioView=view;
 portfolioTabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.portfolioView===view)));
}
for(const tab of portfolioTabs){
 tab.append(el('span','','portfolio-total'));
 tab.lastChild.setAttribute('aria-hidden','true');
 tab.onclick=()=>{
  q('#trash').checked=false;
  setPortfolioView(tab.dataset.portfolioView);
  renderGallery();
 };
}
const projectLimit=60;
const remainingPhotos=id=>projectLimit-(projectGroups.get(id)?.length||0);
let selectedFiles=[];
const photoCount=n=>n+' '+(n===1?'zdjęcie':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'zdjęcia':'zdjęć');
function clearPreviews(){previews.forEach(x=>URL.revokeObjectURL(x));previews=[];preview.replaceChildren();q('#upload-photo-count').textContent='Nie wybrano zdjęć.'}
const allowedImageMimes=new Set(['image/jpeg','image/png','image/webp','image/avif']);
const normalizeImageMime=m=>m==='image/jpg'?'image/jpeg':String(m||'').toLowerCase().trim();
const extImageOK=name=>/\.(jpe?g|png|webp|avif)$/i.test(name||'');
const fileOK=f=>{const m=normalizeImageMime(f?.type);return m?allowedImageMimes.has(m):extImageOK(f?.name)};
function detectImageMime(buf){
 const b=new Uint8Array(buf);
 if(b.length<12)return '';
 if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'image/png';
 if(b.length>=12&&b[0]===82&&b[1]===73&&b[2]===70&&b[3]===70&&b[8]===87&&b[9]===69&&b[10]===66&&b[11]===80)return 'image/webp';
 if(b.length>=16&&b[4]===102&&b[5]===116&&b[6]===121&&b[7]===112){
  const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const boxSize=dv.getUint32(0),limit=Math.min(boxSize>=16?boxSize:b.length,b.length,512);
  const brandAt=off=>String.fromCharCode(b[off],b[off+1],b[off+2],b[off+3]);
  const brands=[brandAt(8)];
  for(let off=16;off+4<=limit;off+=4)brands.push(brandAt(off));
  if(brands.includes('avif')||brands.includes('avis'))return 'image/avif';
 }
 return '';
}
async function canDecodeImage(file){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  return img.naturalWidth>0&&img.naturalHeight>0;
 }catch{return false}
 finally{URL.revokeObjectURL(url)}
}
async function validateUploadFile(file,checkDecode=false){
 if(!file||typeof file.size!=='number'||!file.size)return 'Plik „'+(file?.name||'bez nazwy')+'” jest pusty. Poprzedni wybór pozostał bez zmian.';
 if(file.size>30000000)return 'Plik „'+file.name+'” przekracza limit 30 MB. Poprzedni wybór pozostał bez zmian.';
 const declared=normalizeImageMime(file.type);
 if(declared&&!allowedImageMimes.has(declared)||!declared&&!extImageOK(file.name)){
  return 'Wybierz pliki JPG, PNG, WebP lub AVIF do 30 MB. HEIC wyeksportuj jako JPG.';
 }
 let head;
 try{head=await file.slice(0,512).arrayBuffer()}catch{return 'Nie udało się odczytać pliku „'+file.name+'”.'}
 const detected=detectImageMime(head);
 if(!detected)return 'Zawartość pliku „'+file.name+'” nie jest prawidłowym zdjęciem JPG, PNG, WebP ani AVIF. Poprzedni wybór pozostał bez zmian.';
 if(declared&&declared!==detected)return 'Typ MIME pliku „'+file.name+'” nie zgadza się z jego zawartością. Poprzedni wybór pozostał bez zmian.';
 if((checkDecode||detected==='image/avif')&&!await canDecodeImage(file)){
  return 'Nie udało się odczytać obrazu z pliku „'+file.name+'”. Plik może być uszkodzony lub nieobsługiwany.';
 }
 return '';
}
const dropzone=q('#upload-dropzone'),dropCue=q('#upload-drop-cue');
const defaultDropCue='Przeciągnij pliki tutaj lub wybierz z urządzenia';
let dropTimer=0,dragDepth=0,validationSeq=0,validationTask=Promise.resolve();
function setDropState(state,text){
 clearTimeout(dropTimer);
 if(!dropzone)return;
 if(!state){dropzone.removeAttribute('data-drop');if(dropCue)dropCue.textContent=defaultDropCue;return}
 dropzone.dataset.drop=state;
 if(dropCue&&text)dropCue.textContent=text;
 if(state==='ok')dropTimer=setTimeout(()=>{if(dropzone.dataset.drop==='ok')setDropState('')},2600);
}
function showUploadError(msg,source='picker'){
 q('#upload-status').textContent=msg;
 q('#upload-status').dataset.error='';
 q('#upload-status').setAttribute('aria-live','polite');
 if(source==='drop'||dropzone)setDropState('error','Nie dodano plików — sprawdź komunikat poniżej.');
}
const transforms=new WeakMap();
function syncSelectedFiles(){
 const dt=new DataTransfer();
 selectedFiles.forEach(f=>dt.items.add(f));input.files=dt.files;
}
function setFiles(files,focusIndex,keepDropFeedback=false){
 selectedFiles=files;
 syncSelectedFiles();
 renderPhotoPreviews(keepDropFeedback);
 if(focusIndex!==undefined)(preview.querySelectorAll('.upload-remove-photo')[focusIndex]||input).focus();
}
function addSelectedFiles(incoming,source='picker'){
 if(!incoming.length)return;
 if(uploadButton.disabled){syncSelectedFiles();return}
 const before=[...selectedFiles];
 const files=[...before,...incoming];
 const space=remainingPhotos(q('#destination').value);
 if(files.length>6||files.length>space||incoming.some(f=>!fileOK(f)||!f.size||f.size>30000000)){
  syncSelectedFiles();
  const msg=files.length>space?'Brakuje miejsca w realizacji. Możesz dołączyć jeszcze '+photoCount(space)+'.'
   :files.length>6?'Możesz dodać do 6 zdjęć naraz. Usuń zdjęcie z wyboru lub dodaj mniejszą partię.'
   :'Wybierz pliki JPG, PNG, WebP lub AVIF do 30 MB. HEIC wyeksportuj jako JPG.';
  showUploadError(msg,source);
  return;
 }
 const seq=++validationSeq;
 if(source==='drop'){
  validationTask=(async()=>{
   for(const f of incoming){
    const err=await validateUploadFile(f,true);
    if(seq!==validationSeq)return;
    if(err){syncSelectedFiles();showUploadError(err,'drop');return}
   }
   if(seq!==validationSeq||uploadButton.disabled){syncSelectedFiles();return}
   setFiles(files,undefined,true);
   setDropState('ok','Dodano upuszczone: '+photoCount(incoming.length)+'.');
  })();
  return;
 }
 setFiles(files);
 validationTask=(async()=>{
  for(const f of incoming){
   const err=await validateUploadFile(f,false);
   if(seq!==validationSeq)return;
   if(err){
    setFiles(before,undefined,true);
    showUploadError(err,'picker');
    return;
   }
  }
 })();
}
const hasDraggedFiles=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
form.addEventListener('dragenter',e=>{
 if(!hasDraggedFiles(e))return;
 e.preventDefault();
 dragDepth++;
 setDropState('over','Upuść zdjęcia, aby dodać je do wyboru');
});
form.addEventListener('dragover',e=>{
 if(!hasDraggedFiles(e))return;
 e.preventDefault();
 if(e.dataTransfer)e.dataTransfer.dropEffect='copy';
 if(dropzone&&dropzone.dataset.drop!=='over')setDropState('over','Upuść zdjęcia, aby dodać je do wyboru');
});
form.addEventListener('dragleave',e=>{
 if(!hasDraggedFiles(e))return;
 dragDepth=Math.max(0,dragDepth-1);
 if(dragDepth===0&&dropzone?.dataset.drop==='over')setDropState('');
});
form.addEventListener('drop',e=>{
 e.preventDefault();
 dragDepth=0;
 if(dropzone?.dataset.drop==='over')setDropState('');
 addSelectedFiles([...(e.dataTransfer?.files||[])],'drop');
});
window.addEventListener('dragend',()=>{dragDepth=0;if(dropzone?.dataset.drop==='over')setDropState('')});
input.onchange=()=>addSelectedFiles(Array.from(input.files),'picker');
function renderPhotoPreviews(keepDropFeedback=false){
 clearPreviews();input.setCustomValidity('');flash('');
 if(!keepDropFeedback){
  q('#upload-status').textContent='';q('#upload-status').removeAttribute('data-error');
  if(dropzone?.dataset.drop!=='over')setDropState('');
 }else{
  q('#upload-status').textContent='';q('#upload-status').removeAttribute('data-error');
 }
 const files=[...selectedFiles];
 if(files.length)q('#upload-photo-count').textContent='Wybrane: '+photoCount(files.length)+' (maks. 6).';
 files.forEach((f,i)=>{
  const url=URL.createObjectURL(f);previews.push(url);
  const card=el('div'),image=new Image(),canvas=el('canvas'),turn=button('Obróć','secondary'),up=button('Wcześniej','secondary'),remove=button('Usuń z wyboru','secondary');
  const t=transforms.get(f)||{turn:0,zoom:1,x:50,y:50};transforms.set(f,t);
  const update=()=>{if(image.naturalWidth)drawPhoto(canvas,image,t,320)};
  const meta=el('small'),frame=el('div','','upload-frame'),bar=el('div','','upload-tools');
  const cover=button(i?'Na okładkę':'Okładka','upload-cover');
  cover.disabled=!i;cover.title=i?'Ustaw jako okładkę':'Pierwsze zdjęcie to okładka';
  const position=el('span',String(i+1),'upload-position');
  image.onload=()=>{update();meta.textContent=image.naturalWidth+' × '+image.naturalHeight+(Math.max(image.naturalWidth,image.naturalHeight)<1000?' · niska rozdzielczość':'')};
  image.onerror=()=>{
   if(!card.isConnected)return;
   const rest=selectedFiles.filter(x=>x!==f);
   if(rest.length!==selectedFiles.length){
    setFiles(rest,undefined,true);
    showUploadError('Nie udało się odczytać obrazu z pliku „'+f.name+'”. Plik został pominięty.','picker');
   }else{
    meta.textContent='Nie można odczytać tego pliku.';
   }
  };
  image.src=url;canvas.setAttribute('aria-label',f.name);
  turn.prepend(galleryIcon('rotate'));turn.title='Obróć';turn.setAttribute('aria-label','Obróć');
  turn.onclick=()=>{t.turn=(t.turn+1)%4;update()};
  const down=button('Później','secondary');
  function move(to,control){
   files.splice(i,1);files.splice(to,0,f);setFiles(files);
   const moved=preview.children[to];
   (moved.querySelector('[data-move="'+control+'"]:enabled')||moved.querySelector('.upload-tools button')).focus();
  }
  cover.onclick=()=>move(0,'cover');
  for(const [b,to,icon] of [[up,i-1,'left'],[down,i+1,'right']]){
   b.disabled=to<0||to>=files.length;b.title=b.textContent;
   b.setAttribute('aria-label',b.title+' · zdjęcie '+(i+1));b.dataset.move=icon;b.prepend(galleryIcon(icon));
   b.onclick=()=>move(to,icon);
  }
  remove.classList.add('upload-remove-photo');remove.setAttribute('aria-label','Usuń z wyboru: '+f.name);remove.title='Usuń z wyboru';
  remove.replaceChildren(galleryIcon('clear'));
  remove.onclick=()=>setFiles(files.filter((_,index)=>index!==i),Math.min(i,files.length-2));
  frame.append(canvas,position,cover,remove);bar.append(turn,up,down);
  const options=el('details');options.append(el('summary','Dopasuj kadr'));
  for(const [key,label] of [['zoom','Zbliżenie'],['x','Poziom'],['y','Pion']]){
   const l=el('label',label),r=el('input');r.type='range';r.min=key==='zoom'?1:0;r.max=key==='zoom'?3:100;r.step=key==='zoom'?0.1:1;r.value=t[key];
   r.oninput=()=>{t[key]=Number(r.value);update()};l.append(r);options.append(l);
  }
  card.setAttribute('role','group');card.setAttribute('aria-label','Zdjęcie '+(i+1)+' · '+f.name);
  card.append(frame,bar,meta,options);preview.append(card);
 });
};
function drawPhoto(canvas,image,t,limit){
 const W=image.naturalWidth,H=image.naturalHeight,w=W/t.zoom,h=H/t.zoom;
 const scale=Math.min(1,limit/Math.max(w,h)),odd=t.turn%2;
 canvas.width=Math.max(1,Math.round((odd?h:w)*scale));
 canvas.height=Math.max(1,Math.round((odd?w:h)*scale));
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(t.turn*Math.PI/2);
 const dw=odd?canvas.height:canvas.width,dh=odd?canvas.width:canvas.height;
 ctx.drawImage(image,(W-w)*t.x/100,(H-h)*t.y/100,w,h,-dw/2,-dh/2,dw,dh);
}
async function compressed(file,previews){
 if(!fileOK(file))throw Error('Nieobsługiwany format: '+file.name);
 const url=URL.createObjectURL(file), image=new Image();
 try{
  image.src=url;try{await image.decode()}catch{throw Error('Nie udało się odczytać zdjęcia: '+file.name)}
  let scale=1800;
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Ta przeglądarka nie może przygotować zdjęcia.');
  for(let i=0;i<6;i++){
   drawPhoto(canvas,image,transforms.get(file)||{zoom:1,x:50,y:50,turn:0},scale);
   
   const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.84-i*.045));
   if(blob?.size&&blob.size<=740000){
    if(previews){
     drawPhoto(canvas,image,transforms.get(file)||{zoom:1,x:50,y:50,turn:0},480);
     const small=await new Promise(r=>canvas.toBlob(r,'image/webp',.78));
     if(small?.type==='image/webp'&&small.size<=48000)previews.push(small);
    }
    return blob;
   }
   scale*=.8;
  }
  throw Error('Nie udało się zmniejszyć pliku: '+file.name);
 }finally{URL.revokeObjectURL(url)}
}
const uploadButton=q('#upload-submit'),uploadMeter=q('#upload-meter'),uploadStatus=q('#upload-status');
function uploadPhase(phase,text,done,total){
 uploadButton.dataset.phase=phase;
 uploadButton.textContent=text;
 uploadMeter.hidden=false;
 uploadMeter.setAttribute('aria-label',phase==='prepare'?'Przygotowanie zdjęć':text);
 if(phase==='prepare'){uploadMeter.max=total;uploadMeter.value=done;uploadButton.style.setProperty('--uploaded',100*done/total+'%')}
 else uploadMeter.removeAttribute('value');
 uploadStatus.textContent=text;
}
form.onsubmit=e=>{
 e.preventDefault();
 if(uploadButton.disabled)return;
 uploadStatus.textContent='';uploadStatus.removeAttribute('data-error');uploadStatus.setAttribute('aria-live','polite');
 busy(uploadButton,async()=>{
  try{
  await validationTask;
  const category=form.elements.category.value, files=Array.from(input.files);
  if(!cats[category]||!files.length||files.length>6)throw Error('Wybierz kategorię oraz od 1 do 6 zdjęć.');
  const destination=q('#destination').value, inspiration=destination==='inspiration';
  if(files.length>remainingPhotos(destination))throw Error('Realizacja mieści do 60 zdjęć. Usuń część zdjęć z wyboru lub zmień realizację.');
  const description=inspiration?form.elements.inspirationDescription.value.trim():'';
  if(!destination&&!confirm('Te zdjęcia od razu pojawią się w galerii. Dodać je bez szkicu?'))return;
  const doPublish=!inspiration&&!form.elements.publishFacebook.disabled&&form.elements.publishFacebook.checked, target=fbTarget, caption=form.elements.facebookCaption.value.trim();
  if(doPublish&&isDraft(destination))throw Error('Najpierw opublikuj realizację.');
  if(doPublish&&(!target||caption.length<3))throw Error('Sprawdź połączenie z Facebookiem i wpisz opis posta.');
  const title=form.elements.projectTitle.value;
  for(const control of form.children)if(!control.classList.contains('upload-control'))control.inert=true;
  q('#portfolio-back').disabled=true;
  const data=new FormData();data.append('category',category);
  data.append('destination',destination);data.append('title',title);
  if(inspiration)data.append('inspirationDescription',description);
  const seen=new Set(),small=[];
  for(const [i,f] of files.entries()){
   uploadPhase('prepare','Przygotowuję zdjęcie '+(i+1)+' z '+files.length+'…',i,files.length);
   const blob=await compressed(f,small);
   const hash=String(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())));
   if(seen.has(hash))throw Error('Zdjęcie '+(i+1)+' powtarza się w tej partii. Usuń kopię lub zmień kadr.');
   seen.add(hash);data.append('images',blob,'zdjecie-'+(i+1)+'.jpg');
  }
  if(small.length===files.length)small.forEach(x=>data.append('previews',x,'mini.webp'));
  const signature=JSON.stringify([category,destination,title,description,...seen]);
  const key=form.pending?.signature===signature?form.pending.key:crypto.randomUUID();
  form.pending={signature,key};data.set('operation',key);
  try{sessionStorage.setItem('viki.upload',key)}catch{}
  uploadPhase('sending','Wysyłam i zapisuję zdjęcia…');
  const saved=await api('/api/upload',{method:'POST',body:data});
  uploadPhase('refresh','Zdjęcia zapisane. Odświeżam listę…');
  form.pending=null;try{sessionStorage.removeItem('viki.form')}catch{}
  try{sessionStorage.removeItem('viki.upload')}catch{}
  q('#trash').checked=false;
  setPortfolioView(inspiration?'inspiration':isDraft(destination)?'draft':'public');
  selectedFiles=[];input.value='';form.elements.projectTitle.value='';form.elements.inspirationDescription.value='';clearPreviews();setDropState('');filter.value=category;gallerySearch.value='';
  form.elements.publishFacebook.checked=false;
  if(destination&&destination!=='new'&&!inspiration)q('#destination').value='new';
  syncDestination();
  try{await loadGallery()}catch(e){if(e.session)throw e;}
  uploadStatus.setAttribute('aria-live','off');
  if(doPublish){
   uploadPhase('refresh','Publikuję na Facebooku…');
   try{
    const post=await sendFacebook(target,safeArray(saved).map(x=>x.id),caption);
    flash('Zdjęcia są w galerii. '+(post.duplicate?'Post istniał już na Facebooku.':'Post opublikowano na Facebooku.'));
    if(post.permalink){const a=el('a',' Otwórz post');a.href=post.permalink;a.target='_blank';a.rel='noopener noreferrer';feed.append(a)}
    }catch(e){if(!e.session){
     flash('Zdjęcia są w galerii. Facebook: '+e.message+' Przed ponowieniem sprawdź fanpage. Nie wgrywaj plików ponownie.',true);
     const link=el('a','Przejdź do Publikacji');link.href='#publikacje';
     feed.append(' ',link);
    }}
  }else if(inspiration)flash('Dodano zdjęcia: '+files.length+'. Zobacz je w sekcji „Inspiracje aranżacyjne” w galerii.');
  else if(isDraft(destination))flash('Zapisano szkic. Dodano zdjęcia: '+files.length+'. Klienci ich jeszcze nie widzą.');
  else flash('Dodano zdjęcia: '+files.length+'. '+(destination?'Są dostępne w galerii realizacji.':'W galerii każde z nich jest widoczne osobno.'));
  uploadStatus.textContent='';
  if(!q('#galeria').hidden&&!q('#gallery-author').hidden)revealControl(q('#portfolio-heading'));
  }catch(e){if(!e.session){uploadStatus.setAttribute('aria-live','off');uploadStatus.textContent=e.message;uploadStatus.dataset.error=''}throw e}
  finally{
   for(const control of form.children)control.inert=false;
   q('#portfolio-back').disabled=false;
   delete uploadButton.dataset.phase;uploadMeter.hidden=true;showUploadCaption();
  }
 });
};
q('#gallery-refresh button').onclick=e=>busy(e.currentTarget,async()=>{
 await loadGallery();
 if(!q('#gallery-library').hidden&&!q('#galeria').hidden)revealControl(q('#portfolio-heading'));
});
async function loadGallery(){
 const box=q('#gallery-list'),counter=q('#gallery-count'),request=++galleryLoading;
 box.setAttribute('aria-busy','true');
 if(!galleryLoaded){
  counter.textContent='Wczytuję galerię…';
  box.replaceChildren(...Array.from({length:3},()=>{
   const tile=el('div','','photo gallery-placeholder');tile.setAttribute('aria-hidden','true');tile.append(el('span'),el('i'));return tile;
  }));
 }
 try{
  const fresh=safeArray(await api('/api/gallery?mode=full'));
  if(request!==galleryLoading)return;
  const reveal=!galleryLoaded;photos=fresh;indexGallery();galleryLoaded=true;
  q('#gallery-refresh').hidden=true;
  refreshDestinations();presentationOptions();renderGallery(reveal);
 }catch(e){
  if(request===galleryLoading&&galleryLoaded&&!e.session)q('#gallery-refresh').hidden=false;
  if(request===galleryLoading&&!galleryLoaded){
   box.replaceChildren();
   counter.textContent='Nie udało się wczytać galerii.';
   const retry=button('Spróbuj ponownie','secondary');retry.onclick=()=>busy(retry,loadGallery);box.append(retry);
  }
  throw e;
 }finally{if(request===galleryLoading)box.removeAttribute('aria-busy')}
 if(!form.restored){
  form.restored=true;
  try{
   const draft=JSON.parse(sessionStorage.getItem('viki.form'));
   if(draft&&!form.elements.category.value&&cats[draft.category]){
    form.elements.category.value=draft.category;refreshDestinations();
    const dest=q('#destination');
    dest.value=draft.destination;
    if(dest.selectedIndex<0||dest.selectedOptions[0].disabled){dest.value='new';form.elements.category.value=''}
    form.elements.projectTitle.value=draft.title;form.elements.inspirationDescription.value=draft.inspirationDescription||'';syncDestination();
    flash('Wznowiono formularz. Sprawdź kategorię i cel, a następnie ponownie wybierz pliki.');
   }
  }catch{}
 }
 let key;try{key=sessionStorage.getItem('viki.upload')}catch{}
 if(!key)return;
 const saved=await api('/api/admin/receipt?id='+encodeURIComponent(key));
 if(saved.length){
  flash('Potwierdzono poprzedni zapis. Zdjęcia '+saved.map(x=>'#'+x.id).join(', ')+'. Sprawdź osobno publikację.');
  try{sessionStorage.removeItem('viki.upload')}catch{}
 }else flash('Brak potwierdzenia ostatniej partii. Sprawdź wybór i ponów zapis.',true);
}
// Group once per server response. Searches reuse cards and only build the expanded photos on demand.
function galleryWords(value){
 return value.toLocaleLowerCase('pl').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ł','l');
}
function indexGallery(){
 const groups=new Map(),entries=[];
 const expanded=new Set([...q('#gallery-list').querySelectorAll('details[data-project-photos][open]')].map(d=>d.dataset.projectPhotos));
 for(const item of photos){
  const p=item.project,kind=item.archivedAt||p?.archivedAt?'trash':isInspiration(item)?'inspiration':p&&!p.published?'draft':'public';
  if(p&&!item.archivedAt&&groups.has(p.id)){groups.get(p.id).push(item);continue}
  const items=[item];
  if(p&&!item.archivedAt)groups.set(p.id,items);
  entries.push({kind,items});
 }
 const audit=q('#seo-check div'),gaps=[];
 for(const entry of entries){
  const {items,kind}=entry;
  items.sort((a,b)=>a.project.position-b.project.position);
  const item=items[0],p=item.project;
  entry.category=item.category;
  entry.expanded=!!p&&expanded.has(String(p.id));
  entry.words=galleryWords([cats[item.category],p?.title,p?.summary,p?.town,p?.tags,p?.materials,...items.map(x=>x.alt)].join(' '));
  if(!p||kind==='trash'||p.seoTitle&&p.seoDescription&&p.summary)continue;
  const b=button([p.title,!p.summary&&'skrót',!p.seoTitle&&'tytuł SEO',!p.seoDescription&&'opis SEO'].filter(Boolean).join(' · '),'secondary');
  b.onclick=()=>editor(item);gaps.push(b);
 }
 audit.replaceChildren(el('p',gaps.length?'Wybierz realizację, aby uzupełnić krótki opis lub dane dla wyszukiwarek.':'Wszystkie opisy są kompletne.'),...gaps);
 q('#seo-count').textContent=String(gaps.length);
 projectGroups=groups;portfolioEntries=entries;
}
function galleryStatus(kind){
 const badge=el('span',({public:'Na stronie',draft:'Szkic',inspiration:'Inspiracja aranżacyjna',trash:'W koszu'})[kind],'portfolio-status');
 badge.dataset.status=kind;badge.prepend(galleryIcon(kind));return badge;
}
function galleryThumb(item){
 const image=el('img');image.src=item.src+'?size=small';image.alt='';image.loading='lazy';image.decoding='async';return image;
}
const quickProjectOptions=[['published','W galerii'],['featured','Wyróżnij na wizytówce'],['featuredHome','Na stronie głównej']];
function quickProjectControls(item){
 const p=item.project, controls=el('div','','portfolio-quick-controls'),row=el('div','','portfolio-quick-grid');
 const hint=el('p',p.published?'Wizytówka pokazuje do 3 projektów, najpierw wyróżnione. Strona główna: do 3 zaznaczonych.':'Wyróżnienia będą widoczne dopiero po publikacji w galerii.','hint');
 hint.id='gallery-quick-hint-'+item.id;
 controls.role='group';controls.setAttribute('aria-label','Widoczność realizacji: '+p.title);
 controls.append(row,hint);
 for(const [field,label] of quickProjectOptions){
  const toggle=button(label,'secondary portfolio-quick-toggle');
  toggle.dataset.projectFlag=field;toggle.setAttribute('role','switch');toggle.setAttribute('aria-checked',String(!!p[field]));
  toggle.setAttribute('aria-label',label+': '+p.title);toggle.setAttribute('aria-describedby',hint.id);
  toggle.prepend(el('span','','portfolio-quick-indicator'));toggle.firstChild.setAttribute('aria-hidden','true');
  toggle.onclick=async()=>{
   const enabled=!p[field],switches=[...row.querySelectorAll('button')];
   const focused=toggle===document.activeElement;
   switches.forEach(b=>b.disabled=true);
   try{
    await send('/api/admin/projects/visibility','PUT',{id:p.id,revision:p.revision,field,enabled});
    if(field==='published'&&(portfolioView==='draft'||portfolioView==='public'))setPortfolioView(enabled?'public':'draft');
    try{await loadGallery()}
    catch(e){if(!e.session)flash('Zapisano widoczność. Odśwież panel, aby zobaczyć zmianę.',true);return}
    flash('Zapisano widoczność realizacji.');
    if(focused){
     const card=[...q('#gallery-list').querySelectorAll('[data-project]')].find(x=>x.dataset.project===p.id);
     (card?.querySelector('[data-project-flag="'+field+'"]')||q('#portfolio-heading')).focus({preventScroll:true});
    }
   }catch(e){if(!e.session)flash(e.message,true)}
   finally{switches.forEach(b=>b.disabled=false)}
  };
  row.append(toggle);
 }
 return controls;
}
function projectCard(items,expanded){
 const item=items[0],p=item.project;
 const project=el('article','','portfolio-project'),edit=button('','portfolio-open');
 project.dataset.project=p.id;
 const images=el('span','','portfolio-images');
 images.dataset.count=Math.min(items.length,3);
 for(const photo of items.slice(0,3))images.append(galleryThumb(photo));
 if(items.length>3)images.append(el('span','+'+(items.length-3),'portfolio-more'));
 const status=galleryStatus(p.published?'public':'draft');
 status.id='gallery-status-'+item.id;
 images.append(status);
 const info=el('span','','portfolio-project-copy'),action=el('span','Edytuj','portfolio-edit');
 action.prepend(galleryIcon('edit'));
 const meta=el('span',(cats[item.category]||'Inne')+' · '+photoCount(items.length),'portfolio-project-meta');
 meta.id='gallery-meta-'+item.id;
 const title=el('strong',p.title);title.title=p.title;
 info.append(title,meta,action);
 edit.append(images,info);
 edit.setAttribute('aria-label','Edytuj realizację: '+p.title);
 edit.setAttribute('aria-describedby',status.id+' '+meta.id);
 edit.setAttribute('aria-haspopup','dialog');
 edit.onclick=()=>editor(item);
 const add=button('Dodaj zdjęcia','secondary');
 if(items.length>=projectLimit){
  add.textContent='Limit 60 zdjęć';add.disabled=true;
 }else{
  add.prepend(galleryIcon('plus'));
  add.setAttribute('aria-label','Dodaj zdjęcia do: '+p.title);add.onclick=()=>addToProject(item);
 }
 const details=el('details','','portfolio-project-photos');
 details.dataset.projectPhotos=p.id;
 const summary=el('summary','Zdjęcia i okładki · '+items.length);
 const grid=el('div','','photo-grid');
 details.append(summary,grid);
 const showPhotos=()=>{if(details.open&&!grid.childElementCount)grid.append(...items.map(x=>renderPhoto(x,false,false)))};
 details.ontoggle=showPhotos;
 if(expanded){details.open=true;showPhotos()}
 const tools=el('div','','portfolio-project-tools');
 tools.append(add,details);project.append(edit,quickProjectControls(item),tools);
 return project;
}
function archivedProjectCard(items){
 const item=items[0],p=item.project;
 const card=el('article','','portfolio-project portfolio-project-archived');
 const image=el('div','','portfolio-archived-cover'),title=el('strong',p.title);
 image.append(galleryThumb(item),galleryStatus('trash'));
 const copy=el('div','','portfolio-project-copy');
 copy.append(title,el('span',(cats[item.category]||'Inne')+' · '+photoCount(items.length),'portfolio-project-meta'),el('p',p.wasPublished?'Po przywróceniu wróci na stronę.':'Po przywróceniu nadal będzie szkicem.','hint'));
 const restore=button('Przywróć realizację','secondary');
 restore.setAttribute('aria-label','Przywróć realizację: '+p.title);
 restore.onclick=()=>changeProjectArchive(item,restore,true);
 const purge=permanentTrashButton({kind:'project',id:p.id,token:p.revision},'realizację „'+p.title+'”');
 card.append(image,copy,restore,purge);return card;
}
function permanentTrashButton(target,label){
 const b=button('Usuń na stałe','danger');
 b.setAttribute('aria-label','Usuń na stałe '+label);
 const endpoint='/api/admin/gallery-trash';
 b.onclick=()=>busy(b,async()=>{
  const info=await send(endpoint,'POST',{...target,action:'inspect'});
  if(info.blockers.length){flash(info.blockers.join(' '),true);return}
  const scope=target.kind==='project'?' i przypisane zdjęcia ('+info.photos+')':'';
  if(!confirm('Usunąć na stałe '+label+scope+'? Tego działania nie można cofnąć.'))return;
  await send(endpoint,'POST',{...target,action:'purge',confirm:true});
  try{await loadGallery()}catch(err){if(!err.session)flash('Usunięto na stałe. Odśwież listę kosza.',true);return}
  flash('Usunięto na stałe.');
  q('#portfolio-heading').focus({preventScroll:true});
 });
 return b;
}
async function changeProjectArchive(item,control,restore=false,editorControls){
 const p=item.project;
 const question=restore?'Przywrócić realizację „'+p.title+'”? '+(p.wasPublished?'Znów pojawi się na publicznej stronie.':'Wróci jako szkic niewidoczny dla klientów.'):
  'Przenieść realizację „'+p.title+'” do kosza? '+(p.published?'Zniknie razem ze zdjęciami ze strony. ':'')+'Możesz ją potem przywrócić.';
 if(!confirm(question))return;
 const lock=[control,...(editorControls?[editorControls.save,editorControls.close]:[])];
 lock.forEach(b=>b.disabled=true);
 try{
  await send('/api/admin/projects/archive','PUT',{id:p.id,revision:p.revision,action:restore?'restore':'archive'});
  editorControls?.dialog.close();
  if(restore){q('#trash').checked=false;setPortfolioView(p.wasPublished?'public':'draft')}
  try{await loadGallery()}
  catch(err){if(!err.session)flash('Zapisano zmianę. Odśwież panel, aby zobaczyć aktualny widok.',true);return}
  flash(restore?(p.wasPublished?'Przywrócono realizację na stronę.':'Przywrócono realizację jako szkic.'):'Przeniesiono realizację do kosza. Znajdziesz ją w „Wybór i kosz → Pokaż kosz”.');
  const card=restore&&[...q('#gallery-list').querySelectorAll('[data-project]')].find(node=>node.dataset.project===p.id);
  (card?.querySelector('.portfolio-open')||q('#portfolio-heading')).focus({preventScroll:true});
 }catch(err){if(!err.session){if(editorControls)editorControls.note.textContent=err.message;else flash(err.message,true)}}
 finally{lock.forEach(b=>b.disabled=false)}
}
const selectablePhotos=()=>[...q('#gallery-list').querySelectorAll('input[type=checkbox]')];
function syncGallerySelection(){
 const fields=selectablePhotos(),n=fields.filter(c=>c.checked).length;
 q('#bulk-count').textContent=n?' · '+n:'';
 q('#gallery-selection').hidden=!n;
 q('#selection-total').textContent='Wybrano '+n;
 const select=q('#select-visible');
 select.disabled=!fields.length||n===Math.min(fields.length,60);
 select.textContent=fields.length>60?'Zaznacz pierwsze 60 zdjęć':'Zaznacz widoczne zdjęcia';
}
q('#select-visible').onclick=()=>{
 const fields=selectablePhotos();
 fields.forEach((c,i)=>c.checked=i<60);
 syncGallerySelection();q('#deselect-all').focus({preventScroll:true});
};
q('#deselect-all').onclick=()=>{
 const fields=selectablePhotos();
 const first=fields.find(c=>c.checked);
 fields.forEach(c=>c.checked=false);
 syncGallerySelection();(q('#bulk').open?q('#select-visible'):first||gallerySearch).focus();
};
q('#gallery-list').addEventListener('change',e=>{
 if(e.target.type!=='checkbox')return;
 if(q('#gallery-list').querySelectorAll('input:checked').length>60){
  e.target.checked=false;flash('Wybierz do 60 zdjęć jednocześnie.',true);
 }
 syncGallerySelection();
});
let trashRetentionBox;
function showTrashRetention(visible,box){
 if(!trashRetentionBox&&!visible)return;
 if(!trashRetentionBox){
  const block=el('details','','card trash-retention');
  trashRetentionBox=block;
  block.append(el('summary','Automatyczne porządki w koszu'));
  const hint=el('p','Zasada dotyczy tylko pozycji wyrzucanych od chwili zapisania ustawień. Starsze pozycje można usunąć ręcznie.','hint');
  const status=el('p');status.setAttribute('role','status');
  const form=el('form'),enabled=el('input');enabled.type='checkbox';
  const flag=el('label','Stosuj okres przechowywania','check');flag.prepend(enabled);
  const age=el('input');Object.assign(age,{type:'number',min:'7',max:'365',step:'1',required:true,value:'30'});
  const ageLabel=el('label','Okres w dniach (7–365)');ageLabel.append(age);
  const save=button('Zapisz zasadę'),test=button('Sprawdź bez usuwania','secondary');
  save.type='submit';save.disabled=test.disabled=true;
  const actions=el('div','','actions');actions.append(save,test);
  form.append(flag,ageLabel,actions);block.append(hint,form,status);
  const url='/api/admin/gallery-trash-retention';
  let token='',loaded=false;
  const apply=data=>{
   token=data.policy.token;enabled.checked=data.policy.enabled;age.value=data.policy.days;
   status.textContent=data.automationReady?(enabled.checked?'Automatyczne sprzątanie jest aktywne.':'Automatyczne sprzątanie jest wyłączone.'):
    'Automatyczne sprzątanie jest nieaktywne. Zapis zasady nie uruchamia usuwania.';
  };
  block.ontoggle=()=>{
   if(!block.open||loaded)return;
   void api(url).then(data=>{apply(data);loaded=true;save.disabled=test.disabled=false})
    .catch(e=>{if(!e.session)status.textContent=e.message});
  };
  form.onsubmit=e=>{
   e.preventDefault();
   void busy(save,async()=>{apply(await send(url,'PUT',{token,enabled:enabled.checked,days:Number(age.value)}));status.textContent='Zapisano zasadę. '+status.textContent;});
  };
  test.onclick=()=>busy(test,async()=>{
   const r=await send(url,'POST',{});
   status.textContent='Podgląd zapisanej zasady: spełnia warunki '+r.eligible+', zablokowane '+r.blocked+'. '+(r.more?'To nie jest pełna lista. ':'')+'Nic nie usunięto.';
  });
  box.before(block);
 }
 trashRetentionBox.hidden=!visible;
}
function renderGallery(reveal=false){
 const trash=q('#trash').checked,box=q('#gallery-list');
 showTrashRetention(trash,box);
 clearGallery.hidden=!gallerySearch.value&&!filter.value&&!trash&&portfolioView==='all';
 if(!galleryLoaded)return;
 q('#archive').textContent=trash?'Przywróć zaznaczone':'Przenieś do kosza';
 q('#move').hidden=q('#move-category').hidden=trash;
 const terms=galleryWords(gallerySearch.value).trim().split(/\s+/).filter(Boolean);
 const totals={all:0,draft:0,public:0,inspiration:0};
 const projects=[],singles=[],inspirations=[];
 for(const entry of portfolioEntries){
  const {category,words,kind,items}=entry;
  if(filter.value&&category!==filter.value||!terms.every(t=>words.includes(t)))continue;
  if(kind!=='trash'){totals.all++;totals[kind]++}
  if(trash?kind!=='trash':kind==='trash'||portfolioView!=='all'&&portfolioView!==kind)continue;
  if(items[0].project&&(trash?!!items[0].project.archivedAt:true))projects.push(entry);
  else if(kind==='inspiration')inspirations.push(entry);
  else singles.push(entry);
 }
 for(const tab of portfolioTabs){
  tab.lastChild.textContent=String(totals[tab.dataset.portfolioView]);
  tab.setAttribute('aria-pressed',String(!trash&&tab.dataset.portfolioView===portfolioView));
 }
 const count=(n,a,b,c)=>n+' '+(n===1?a:n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?b:c);
 q('#gallery-count').textContent=trash?'Kosz · '+count(projects.length,'realizacja','realizacje','realizacji')+' · '+photoCount(singles.length)+' osobno':[
  projects.length?count(projects.length,'realizacja','realizacje','realizacji'):'',
  singles.length?'osobno '+photoCount(singles.length):'',
  inspirations.length?count(inspirations.length,'inspiracja','inspiracje','inspiracji'):''
 ].filter(Boolean).join(' · ')||'Brak pozycji w tym widoku';
 const nodes=projects.length&&trash?[el('h3','Realizacje w koszu','portfolio-list-heading')]:[];
 for(const entry of projects)nodes.push(entry.node??=(trash?archivedProjectCard(entry.items):projectCard(entry.items,entry.expanded)));
 for(const [label,entries] of [[trash?'Pojedyncze zdjęcia w koszu':'Pojedyncze zdjęcia prac',singles],['Inspiracje aranżacyjne',inspirations]]){
  if(!entries.length)continue;
  nodes.push(el('h3',label,'portfolio-list-heading'));
  for(const entry of entries)nodes.push(entry.node??=renderPhoto(entry.items[0],trash,reveal));
 }
 if(!nodes.length){
  const text=terms.length?'Nie znaleziono zdjęć ani realizacji pasujących do wyszukiwania.':trash?'Kosz jest pusty.':'Nie ma jeszcze zdjęć w tym widoku.';
  nodes.push(el('p',text,'empty'));
 }
 const marked=[...box.querySelectorAll('input:checked')];
 box.replaceChildren(...nodes);
 // Never include a hidden photo in a bulk action.
 for(const field of marked)if(!field.isConnected)field.checked=false;
 syncGallerySelection();
}
function showGalleryAuthor(author){
 q('#gallery-library').hidden=author;
 q('#gallery-author').hidden=!author;
 if(!author){dragDepth=0;setDropState('')}
}
q('#portfolio-back').onclick=()=>revealControl(q('#portfolio-add'));
function addToProject(item){
 const destination=q('#destination');
 if(input.files.length&&destination.value!==item.project.id&&!confirm('Masz już wybrane zdjęcia. Dodać je do tej realizacji?'))return;
 if(destination.value!==item.project.id)form.elements.publishFacebook.checked=false;
 form.elements.category.value=item.category;
 refreshDestinations();
 destination.value=item.project.id;
 syncDestination();
 saveUploadDraft();
 revealControl(input);
}
function renderPhoto(item,trash,reveal){
  const card=el('article','',reveal===true?'photo gallery-reveal':'photo'),im=galleryThumb(item);
  const inspiration=isInspiration(item),p=item.project;
  const caption=(item.alt||'').replace(/^zdjęcie przykładowe:\s*/i,'');
  im.alt=item.alt||cats[item.category];card.dataset.photo=item.id;
  const frame=el('div','','portfolio-frame');frame.append(im);
  if(p){
   frame.append(el('span',p.position===0?'Okładka':'Zdjęcie '+(p.position+1),'portfolio-position'));
  }else frame.append(galleryStatus(trash?'trash':inspiration?'inspiration':'public'));
  card.append(frame);
  if(caption)card.append(el('strong',caption,'portfolio-caption'));
  if(!trash&&inspiration)card.append(el('p','Widoczna w inspiracjach · bez Facebooka','hint'));
  if(!p)card.append(el('p',cats[item.category]||'Inne'));
  if(!trash){
   const describe=button('Zmień opis','secondary'),fields=el('form','','portfolio-description');
   describe.prepend(galleryIcon('edit'));describe.setAttribute('aria-expanded','false');
   const label=field('alt','Krótki opis','textarea',caption,inspiration?130:160),apply=button('Zapisz opis'),cancel=button('Anuluj','secondary');
   const text=label.lastChild;text.rows=2;apply.type='submit';fields.hidden=true;
   fields.append(label,apply,cancel);
   const showDescription=open=>{
    fields.hidden=!open;describe.setAttribute('aria-expanded',String(open));
    if(open)text.focus();else{fields.reset();text.value=caption;describe.focus()}
   };
   describe.onclick=()=>showDescription(fields.hidden);
   cancel.onclick=()=>showDescription(false);
   fields.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();showDescription(false)}};
   fields.onsubmit=e=>{
    e.preventDefault();
    if(!text.value.trim()){text.focus();return}
    changePhotos(apply,inspiration?'describe-inspiration':'describe',[item.id],text.value.trim());
   };
   describe.classList.add('portfolio-edit-description');
   card.append(describe,fields);
  }
  if(p){
   if(p.published){
    const menu=el('details');menu.append(el('summary','Okładki strony'));
    for(const slot of ['home','contact',item.category]){
     const label=slot==='contact'?'sekcji Kontakt':slot==='home'?'strony głównej':'kategorii';
     const set=button(slot==='contact'?'Ustaw jako tło Kontaktu':'Na okładkę '+label,'secondary'),reset=button(slot==='contact'?'Przywróć domyślne tło Kontaktu':'Przywróć domyślną okładkę '+label,'secondary');
     for(const btn of [set,reset])btn.onclick=()=>busy(btn,async()=>{
      await send('/api/admin/cover','PUT',{slot,id:btn===set?item.id:null});flash('Zapisano wybór okładki '+label+'.');
     });
     menu.append(set,reset);
    }
    card.append(menu);
   }
  }else{
   const mark=el('label','Zaznacz','check'),checkbox=el('input');checkbox.type='checkbox';checkbox.value=item.id;
   checkbox.setAttribute('aria-label','Zaznacz zdjęcie '+item.id+(caption?' · '+caption:''));
   mark.prepend(checkbox);card.append(mark);
   const b=button(trash?'Przywróć':'Do kosza','secondary');
   b.onclick=()=>changePhotos(b,trash?'restore':'archive',[item.id]);
   if(trash)card.append(b,permanentTrashButton({kind:'photo',id:item.id,token:item.archiveToken},'zdjęcie '+item.id));
   else{
    const menu=el('details');menu.append(el('summary','Opcje'));
    if(!inspiration){
     const group=button('Grupuj','secondary');group.onclick=()=>editor(item);menu.append(group);
    }
    menu.append(b);card.append(menu);
   }
  }
  return card;
}
function field(name,title,type,value='',max){
 const l=el('label');l.append(el('span',title));let x;
 if(type==='select'){x=el('select');for(let i=5;i>0;i--)x.add(new Option(i+' / 5',i));}
 else if(type==='textarea'){x=el('textarea');x.rows=4}
 else{x=el('input');x.type=type}
 if(max)x.maxLength=max;
 x.name=name;x.value=value;
 if(type!=='number')x.required=true;
 if(type==='number'){x.min='1';x.max='99999';x.step='1';x.placeholder='Automatyczna'}
 l.append(x);return l;
}
function reviewForm(f,item){
 const edit=!!item,v=item||{};
 const row=el('div','','two');row.append(field('rating','Ocena','select',v.rating||5),field('order','Kolejność','number',v.order&&v.order!==99999?v.order:''));
 const check=el('label','','check'), p=el('input');p.type='checkbox';p.name='published';p.checked=!!v.published;check.append(p,el('span','Pokaż opinię na stronie głównej'));
 const b=button(edit?'Zapisz zmiany':'Zapisz opinię');b.type='submit';const controls=el('div','','actions');controls.append(b);
 if(edit){
  const del=button('Usuń opinię','danger');del.onclick=()=>{if(checkDelete('tę opinię'))busy(del,async()=>{await api('/api/admin/testimonials/'+item.id,{method:'DELETE'});await loadReviews();flash('Opinia usunięta.')})};controls.append(del)
 }
 f.append(field('author','Autor','text',v.author||'',100),row,field('quote','Treść opinii','textarea',v.quote||'',1500),check,controls);
 const extra=el('details'),featured=el('input'),flag=el('label','Wyróżnij (pierwszeństwo w 3 widocznych od razu)','check'),preview=el('p','','message');
 featured.type='checkbox';featured.checked=!!v.featured;flag.prepend(featured);
 extra.append(el('summary','Źródło i powiązanie'));
 for(const [name,label,type,max] of [['source','Źródło','text',80],['original','Link do oryginału HTTPS','url',500],['day','Data opinii','date',10]]){
  const l=field(name,label,type,v[name]||'',max);l.lastChild.required=false;extra.append(l);
 }
 const project=el('select');project.name='projectSlug';project.setAttribute('aria-label','Powiązana realizacja');
 project.add(new Option('Bez powiązania',''));
 if(v.projectSlug)project.add(new Option(v.projectSlug,v.projectSlug,true,true));
 extra.ontoggle=async()=>{
  if(!extra.open||project.dataset.ready)return;
  try{
   for(const a of await api('/api/gallery?mode=full')){
    const p=a.project;if(p?.position===0&&p.slug!==v.projectSlug)project.add(new Option(p.title,p.slug));
   }
   project.dataset.ready='1';
  }catch(err){flash(err.message,true)}
 };
 extra.append(project,flag);
 const show=button('Podgląd opinii','secondary');
 show.onclick=()=>preview.textContent='★'.repeat(Number(f.elements.rating.value))+' · „'+f.elements.quote.value+'” — '+f.elements.author.value;
 controls.before(extra,show,preview);
 f.onsubmit=e=>{e.preventDefault();const fields=f.elements;busy(b,async()=>{
  const payload={source:fields.source.value,original:fields.original.value,day:fields.day.value,projectSlug:project.value,featured:featured.checked,author:fields.author.value.trim(),quote:fields.quote.value.trim(),rating:Number(fields.rating.value),order:fields.order.value||null,published:p.checked};
  await send('/api/admin/testimonials'+(edit?'/'+item.id:''),edit?'PUT':'POST',payload);
  if(!edit){f.reset();preview.textContent=''}await loadReviews();flash(payload.published?'Opinia opublikowana na stronie głównej.':'Zapisano szkic opinii.');
 })};
}
reviewForm(q('#review-form'));
async function loadReviews(){
 const data=safeArray(await api('/api/admin/testimonials')), box=q('#reviews');
 box.replaceChildren();
 if(!data.length){box.append(el('p','Nie ma jeszcze żadnej opinii.','empty'));return}
 for(const item of data){
  const wrap=el('details','','entry'), summary=el('summary','','admin-list-summary'),f=el('form');
  summary.append(el('strong',item.author),el('span',item.rating+'/5 · '+(item.published?'Na stronie':'Szkic'),'badge'),el('span',shortLine(item.quote),'admin-row-detail'));
  reviewForm(f,item);wrap.append(summary,f);box.append(wrap);
 }
}
q('#refresh-inbox').onclick=e=>busy(e.currentTarget,async()=>{await loadInbox();flash('Zgłoszenia odświeżone.')});
function inquiryInspiration(entry){
 const block=el('div','','case-inspiration');
 const label=el('p',null,'case-inspiration-title');
 label.append(el('strong',entry.whole?'Realizacja: ':'Zdjęcie: '));
 const link=el('a',entry.title||'Otwórz inspirację');
 link.href='/galeria.html?foto='+encodeURIComponent(entry.id);link.target='_blank';link.rel='noopener noreferrer';
 label.append(link);block.append(label);
 for(const [caption,value] of [['Co się podoba: ',entry.like],['Notatka klienta: ',entry.note]]){
  if(!value)continue;
  const line=el('p');
  line.append(el('strong',caption),document.createTextNode(value));block.append(line);
 }
 return block;
}
const canMarkOpened=item=>!item.archived&&item.notify_status!=='manual'&&(item.status||'Nowe')==='Nowe'&&!item.history?.some(h=>h.reason==='opened');
async function openInquiry(item){
 if(!canMarkOpened(item))return item;
 const {changed,...update}=await send('/api/admin/inquiries-v2/opened','POST',{id:item.id});
 if(changed)return {...item,...update};
 // In a second tab the case might have moved or been archived while we opened it.
 return safeArray(await api('/api/admin/inquiries-v2?lead='+encodeURIComponent(item.id))).find(t=>t.id===item.id);
}
let inboxRequest=0;
async function loadInbox(){
 const box=q('#inbox'),request=++inboxRequest,counter=q('#inbox-count');
 counter.textContent='Wczytuję zapytania…';
 box.setAttribute('aria-busy','true');
 let items,next;
 try{
  [items,next]=await Promise.all(['/api/admin/inbox','/api/admin/inquiries-v2'].map(path=>api(path)));
  if(!Array.isArray(items)||!Array.isArray(next))throw Error('Nie udało się odczytać zapytań.');
 }catch(error){
  if(request!==inboxRequest||error.session)return;
  counter.textContent=box.querySelector('.inbox-toolbar')?'Lista nie została odświeżona. Spróbuj ponownie.':'Nie udało się pobrać listy. Użyj przycisku „Odśwież”.';
  if(!box.querySelector('.inbox-toolbar'))box.replaceChildren();
  throw error;
 }finally{if(request===inboxRequest)box.removeAttribute('aria-busy')}
 if(request!==inboxRequest)return;
 const previous=historyFocus?null:box.querySelector('.inbox-toolbar');
 const draft=box.querySelector('#manual-case');
 box.replaceChildren();
 box.append(draft||manualCase());
 const tools=inboxTools(box,previous);
 const known=new Set(),more=button('Wczytaj starsze zapytania','secondary');
 let last;
 box.append(more);
 function addPage(rows,pinned=false){
 if(!pinned){last=rows.at(-1);more.hidden=rows.length<100}
 for(const item of rows){
  if(known.has(item.id))continue;
  known.add(item.id);
  const row=el('article','','entry inbox-list-item'), title=button('','inbox-open-case');
  const card=el('details','','inbox-advanced'),advanced=el('summary','···');
  const statusLabel=el('span',item.status||'Nowe','badge inbox-case-status');
  const name=item.name||'Bez imienia';
  advanced.setAttribute('aria-label','Dodatkowa obsługa: '+name);
  advanced.title='Dodatkowa obsługa';
  const date=new Date(item.created_at),created=Number.isNaN(date.getTime())?'':new Intl.DateTimeFormat('pl-PL',{dateStyle:'short',timeZone:'Europe/Warsaw'}).format(date);
  const subject=cats[item.category]||(item.category==='szafa'?'Szafa / garderoba':item.kind==='project'?'Zapytanie o projekt':'Zwykłe pytanie');
  const detailLine=el('span','','admin-row-detail');
  function updateTitle(){
   const label=item.status||'Nowe';
   statusLabel.textContent=label;
   title.setAttribute('aria-label','Otwórz sprawę: '+name+' · '+label);
   if(item.archived)title.removeAttribute('aria-haspopup');else title.setAttribute('aria-haspopup','dialog');
   const closedReason=label==='Zamknięte'&&item.meta?.reason?'Powód: '+shortLine(item.meta.reason,60):'';
   detailLine.textContent=[subject,item.town,created,item.files.length&&'Zdjęcia: '+item.files.length,closedReason].filter(Boolean).join(' · ');
  }
  updateTitle();
  const copy=el('span','','inbox-case-copy'),chevron=el('span','›','desk-chevron');
  chevron.setAttribute('aria-hidden','true');
  copy.append(el('strong',name),detailLine);
  title.append(copy,statusLabel,chevron);
  row.append(title,card);row.dataset.lead=item.id;card.append(advanced);
  const openAdvanced=()=>{card.open=true;advanced.focus({preventScroll:true});advanced.scrollIntoView({block:'nearest'})};
  const refreshRow=async(options={})=>{
   if(!row.isConnected||q('#zgloszenia').hidden)return;
   try{
    const fresh=safeArray(await api('/api/admin/inquiries-v2?lead='+encodeURIComponent(item.id))).find(t=>t.id===item.id);
    if(!row.isConnected)return;
    if(!fresh){row.remove();tools.remove(row);return}
    Object.assign(item,fresh);updateTitle();
    if(card.open)card.open=false;
    card.replaceChildren(advanced);advancedStart=true;
    tools.update();
    if(!options.background){
     if(!row.hidden)title.focus({preventScroll:true});else tools.focusFilter();
    }
   }catch(e){if(!e.session)flash('Nie udało się odświeżyć sprawy. Użyj przycisku odświeżania.',true)}
  };
  const openCase=(day='')=>{
   if(item.archived)return openAdvanced();
   return customerCard(item,day,'',day?0:-1,'',refreshRow);
  };
  title.onclick=()=>openCase();
  tools.register(row,item,openCase);
  let advancedStart=true;
  card.addEventListener('toggle',()=>{
   advanced.textContent=card.open?'Zwiń dodatkową obsługę':'···';
   if(!card.open||!advancedStart)return;
   advancedStart=false;
  const shortcuts=el('div','','actions');
  card.append(shortcuts,el('p',[item.email,item.town,cats[item.category]||(item.category==='szafa'?'Szafa / garderoba':'')].filter(Boolean).join(' · ')),el('p',item.message,'message'));
  card.append(el('p',[item.preference==='phone'&&item.phone?'Prosi o telefon':item.email?'Kontakt e-mail':item.phone?'Kontakt telefoniczny':'Brak danych do kontaktu',item.requested&&'Termin: '+item.requested].filter(Boolean).join(' · ')));
  if(item.phone){const tel=el('a',item.phone,'secondary');tel.href='tel:'+item.phone.replace(/[^+0-9]/g,'');card.append(tel)}
  for(const x of item.inspirations)card.append(inquiryInspiration(x));
  let work=leadForm(item,shortcuts),refreshFilter=false;
  card.append(work);
  card.ontoggle=()=>{if(!card.open&&refreshFilter){refreshFilter=false;tools.update()}};
  if(canMarkOpened(item)){
   work.inert=shortcuts.inert=true;
   void (async()=>{
   try{
    const fresh=await openInquiry(item);
    if(!card.isConnected)return;
    if(!fresh||fresh.archived){await loadInbox();return}
    if(item.revision===fresh.revision)return;
    Object.assign(item,fresh);updateTitle();
    shortcuts.replaceChildren();
    const next=leadForm(item,shortcuts);work.replaceWith(next);work=next;
    if(card.open)refreshFilter=true;else tools.update();
   }catch(e){if(!e.session)flash('Nie udało się oznaczyć zapytania jako otwartego. '+e.message,true)}
   finally{work.inert=shortcuts.inert=false}
   })();
  }
  if(item.dimensions)card.append(el('p','Wymiary: '+item.dimensions,'hint'));
  const actions=el('div','','actions');
  for(const [i,file] of item.files.entries()){
   const link=el('a','Pobierz zdjęcie '+(i+1),'secondary');link.href='/api/admin/inquiries-v2/'+item.id+'/'+file;actions.append(link);
  }
  if(/^[^\s<>?&#]+@[^\s<>?&#]+\.[^\s<>?&#]+$/.test(item.email)){const a=el('a','Odpowiedz e-mailem','secondary');a.href='mailto:'+encodeURIComponent(item.email).replace(/%40/g,'@');actions.append(a)}
  const del=button('Usuń zgłoszenie','danger');del.onclick=()=>{if(checkDelete('zgłoszenie wraz ze zdjęciami'))busy(del,async()=>{await api('/api/admin/inquiries-v2/'+item.id,{method:'DELETE'});await loadInbox();flash('Usunięto zgłoszenie i zdjęcia.')})};actions.append(del);
  const status={manual:'Wpis ręczny',sent:'Powiadomienie przyjęte do wysyłki',failed:'E-mail nie wysłany',not_configured:'Powiadomienia niepodłączone',pending:'Status e-maila niepotwierdzony'};
  if(item.delivery_log.length){
   const log=el('details');log.append(el('summary','Historia powiadomień'));
   for(const event of item.delivery_log)log.append(el('p',new Date(event.started).toLocaleString('pl-PL')+' · '+status[event.state]));
   if(item.notify_status==='failed'&&item.delivery_log.length<3&&Date.now()-item.created_at<23*3600000){
    const retry=button('Ponów powiadomienie pracowni','secondary');
    retry.onclick=()=>{if(confirm('Ponowić e-mail do pracowni o tym zgłoszeniu?'))busy(retry,async()=>{
     const result=await send('/api/admin/retry-delivery','POST',{id:item.id});
     await loadInbox();flash(status[result.state]);
    })};log.append(retry);
   }
   card.append(log);
  }
  if(item.source||item.meta.priority)card.append(el('p',[item.source,item.meta.priority].filter(Boolean).join(' · '),'hint'));
  const related=button('Sprawy klienta','secondary');
  related.onclick=()=>busy(related,async()=>{
   const entries=await api('/api/admin/inquiries-v2?customer='+encodeURIComponent(item.customer));
   const group=el('div');
   for(const entry of entries){
    const link=button(new Date(entry.created_at).toLocaleDateString('pl-PL')+' · '+entry.message.slice(0,55),'secondary');
    link.onclick=()=>{historyFocus=entry.id;loadInbox().catch(e=>flash(e.message,true))};
    group.append(link);
   }
   related.replaceWith(group);
  });
  card.append(related);
  card.append(el('p',status[item.notify_status]||'','hint'),actions);
  });
 }
 }
 addPage(next);
 more.onclick=()=>busy(more,async()=>{
  const params=new URLSearchParams({before:last.created_at,cursor:last.id});
  const rows=await api('/api/admin/inquiries-v2?'+params);
  if(!more.isConnected)return;
  addPage(rows);
  tools.update();
 });
 if(historyFocus&&!known.has(historyFocus)){
  const rows=await api('/api/admin/inquiries-v2?lead='+encodeURIComponent(historyFocus));
  if(request!==inboxRequest)return;
  addPage(rows,true);
 }
 queueMicrotask(tools.update);

 let legacyCursor;
 const older=button('Wczytaj starsze wiadomości z dawnego formularza','secondary');
 box.append(older);
 older.onclick=()=>busy(older,async()=>{
  const rows=await api('/api/admin/inbox?before='+encodeURIComponent(legacyCursor));
  if(!older.isConnected)return;
  addLegacy(rows);
  tools.update();
 });
 function addLegacy(rows){
  older.hidden=rows.length<100;
  legacyCursor=rows.at(-1)?.id;
  for(const m of rows){
   const wrap=el('details','','entry'), s=el('summary',m.name||'Zgłoszenie'), raw=String(m.created_at||''), t=new Date(raw.includes('T')?raw:raw.replace(' ','T')+'Z');
   if(!Number.isNaN(t.getTime()))s.append(el('span',new Intl.DateTimeFormat('pl-PL',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Warsaw'}).format(t),'badge'));
   const actions=el('div','','actions'), b=button('Usuń zgłoszenie','danger');
   const email=String(m.email||'');
   if(/^[^\s<>?&#]+@[^\s<>?&#]+\.[^\s<>?&#]+$/.test(email)&&!email.endsWith('.invalid')){const a=el('a','Odpowiedz e-mailem','secondary');a.href='mailto:'+encodeURIComponent(email).replace(/%40/g,'@');actions.append(a)}
   b.onclick=()=>{if(checkDelete('to zgłoszenie'))busy(b,async()=>{await api('/api/admin/inbox/'+m.id,{method:'DELETE'});await loadInbox();flash('Zgłoszenie usunięte.')})};
   actions.append(b);wrap.append(s,el('p',email),el('p',m.message,'message'),actions);tools.register(wrap,m);
  }
 }
 addLegacy(items);
}
const settingsForm=q('#settings-form'), facebookForm=q('#facebook-publish-form');
const settingsRoot=q('#ustawienia'),settingsMenu=q('.settings-menu',settingsRoot);
function showSettingsGroup(group){
 for(const page of settingsRoot.querySelectorAll('[data-settings-page]'))page.hidden=page.dataset.settingsPage!==group;
 for(const control of settingsMenu.querySelectorAll('[data-settings-to]'))control.setAttribute('aria-pressed',String(control.dataset.settingsTo===group));
 settingsForm.hidden=group==='demo';
}
settingsMenu.onclick=e=>{
 const choice=e.target.closest('[data-settings-to]');
 if(choice)showSettingsGroup(choice.dataset.settingsTo);
};
let revealingInvalid=false;
settingsForm.addEventListener('invalid',e=>{
 if(revealingInvalid)return;
 revealingInvalid=true;queueMicrotask(()=>{revealingInvalid=false});
 const page=e.target.closest('[data-settings-page]');
 if(page?.hidden||e.target.closest('details:not([open])'))revealControl(e.target);
},true);

const settingKeys=['reviewUrl','availability','availabilityNote','untilMonth','companyName','contactName','location','phone','email','serviceArea','about','facebookUrl','notificationEmail','googleMapsUrl','facebookPageId','facebookPostPrefix'];
const settingsStatus=q('#settings-status'), facebookStatus=q('#facebook-status');
const settingMessage=(n,t,error=false)=>{n.dataset.kind=error?'error':'ok';n.textContent=t};
let settingsRev=0, settingsReady=false;
function renderOffer(items){
 const box=q('#offer-items');
 box.replaceChildren();
 function update(){
  const nodes=[...box.children];
  nodes.forEach((row,i)=>{
   row.querySelector('[data-up]').disabled=!i;
   row.querySelector('[data-down]').disabled=i===nodes.length-1;
  });
 }
 for(const item of items||Object.keys(cats).map(key=>({key,visible:true}))){
  const row=el('div'),label=el('label',null,'check'),visible=el('input');
  row.dataset.key=item.key;
  visible.type='checkbox';visible.checked=item.visible;
  label.append(visible,document.createTextNode('Pokaż · '+cats[item.key]));
  row.append(label);
  for(const [field,title,max] of [['name','Nazwa',32],['text','Opis',150]]){
   const l=el('label',title),input=el(field==='name'?'input':'textarea');
   input.maxLength=max;input.value=item[field]||'';
   input.placeholder=field==='name'?cats[item.key]:'Domyślny opis kategorii';
   l.append(input);row.append(l);
  }
  const actions=el('div',null,'actions');
  for(const [key,title] of [['up','Wyżej'],['down','Niżej']]){
   const b=button(title,'secondary');b.dataset[key]='';
   b.setAttribute('aria-label',title+' · '+cats[item.key]);
   b.onclick=()=>{
    if(key==='up')box.insertBefore(row,row.previousElementSibling);
    else box.insertBefore(row.nextElementSibling,row);
    update();row.querySelector('input').focus();
   };
   actions.append(b);
  }
  row.append(actions);box.append(row);
 }
 update();
}
function applySettings(data,fillCaption=false){
 renderOffer(data.settings.offer);
 settingsForm.elements.offerAutoplay.checked=data.settings.offerAutoplay!==false;
 settingsForm.elements.offerSeconds.value=data.settings.offerSeconds??5;
 settingsRev=data.revision;
 for(const k of settingKeys)settingsForm.elements[k].value=data.settings[k]||'';
 if(fillCaption&&!facebookForm.elements.message.value.trim())facebookForm.elements.message.value=data.settings.facebookPostPrefix||'';
 q('#settings-fields').disabled=false;
 settingsReady=true;
 const qr=q('#review-qr');qr.replaceChildren();
 if(data.settings.reviewUrl){
  const code=qrcode(0,'M');code.addData(data.settings.reviewUrl);code.make();
  qr.insertAdjacentHTML('beforeend',code.createSvgTag(5));
  const link=el('a','Pobierz kod QR opinii');link.download='opinia.svg';
  link.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr.firstElementChild.outerHTML);
  qr.append(link,el('p','Przed wydrukiem zeskanuj kod i sprawdź nazwę pracowni oraz formularz opinii.'));
 }
}
async function connectionInfo(){
 const target=q('#desk-status');
 target.textContent='Wczytuję stan połączeń…';
 try{
  const data=await api('/api/admin/studio');
  const more=el('div','','desk-more'),fb=el('p',fbState.textContent);
  const notif=data.mail?.notifications,replies=data.mail?.replies;
  const notifText=notif?.configured
   ?'Powiadomienia e-mail: skonfigurowane'+(notif.testMode?' (tryb TEST · tylko dozwolona skrzynka)':'')
   :'Powiadomienia e-mail: nieskonfigurowane'+(notif?.missing?.length?' (brak: '+notif.missing.join(', ')+')':'');
  const replyText=replies?.ready
   ?'Odpowiedzi e-mail z panelu: gotowe'+(replies.testMode?' (tryb TEST · wysyłka wyłącznie na '+replies.forcedRecipient+')':'')
   :'Odpowiedzi e-mail z panelu: zablokowane'+(replies?.missing?.length?' (brak: '+replies.missing.join(', ')+')':'');
  more.append(
   el('p',data.expired?'Poprzedni termin jest już ukryty.':data.availability||'Dostępność ukryta.'),
   fb,
   el('p',notifText),
   el('p',replyText),
   el('p',notif?.deliveryNote||'Wskaźnik konfiguracji nie potwierdza doręczenia wiadomości do skrzynki.','hint'),
   el('p','Bez konfiguracji e-mail (sprawy aktywne) · '+data.tasks.filter(x=>x.status!=='Zamknięte'&&x.notify_status==='not_configured').length)
  );
  q("#desk-status").replaceChildren(more);
 }catch{target.textContent='Nie udało się odczytać stanu połączeń.'}
}
const demoCard=q('#demo-visibility-card'),demoForm=q('#demo-visibility-form'),demoFields=q('fieldset',demoForm);
const demoStatus=q('#demo-visibility-status'),demoRefresh=q('#demo-visibility-refresh'),demoEndpoint='/api/admin/demo-visibility';
let demoRevision=0;
function showDemoSettings(data){
 demoCard.hidden=data.available===false;
 const demoChoice=q('[data-settings-to=demo]',settingsMenu);
 demoChoice.hidden=demoCard.hidden;
 if(demoCard.hidden){
  if(demoChoice.getAttribute('aria-pressed')==='true')showSettingsGroup('availability');
  return;
 }
 demoRevision=data.revision;
 demoForm.elements.projects.checked=data.projects;
 demoForm.elements.inquiries.checked=data.inquiries;
 demoFields.disabled=false;demoRefresh.hidden=true;
}
async function loadDemoSettings(){
 demoFields.disabled=true;demoStatus.textContent='';
 try{showDemoSettings(await api(demoEndpoint))}
 catch(e){if(!e.session){demoCard.hidden=false;demoRefresh.hidden=false;demoStatus.textContent=e.message}}
}
demoRefresh.onclick=loadDemoSettings;
demoForm.onsubmit=async e=>{
 e.preventDefault();
 const settings={revision:demoRevision,projects:demoForm.elements.projects.checked,inquiries:demoForm.elements.inquiries.checked};
 demoFields.disabled=true;demoStatus.textContent='Zapisuję…';
 try{
  showDemoSettings(await send(demoEndpoint,'PUT',settings));
  demoStatus.textContent='Zapisano. Odśwież otwartą stronę, aby zobaczyć zmianę.';
 }catch(e){if(!e.session){demoStatus.textContent=e.message;demoRefresh.hidden=false}}
 finally{demoFields.disabled=false}
};
async function loadSettings(){
 q('#desk-status').textContent='Wczytuję stan połączeń…';
 const results=await Promise.allSettled([settingsReady?Promise.resolve():api('/api/admin/settings').then(d=>applySettings(d,true)),loadFacebookGallery(),loadFacebookTarget(),loadWorkshop(),loadDemoSettings()]);
 await connectionInfo();
 const failure=results.find(r=>r.status==='rejected');if(failure)throw failure.reason;
}
settingsForm.onsubmit=async e=>{
 e.preventDefault();const button=q('button[type="submit"]',settingsForm);button.disabled=true;
 settingMessage(settingsStatus,'Zapisuję…');
 try{
  const payload=Object.fromEntries(settingKeys.map(k=>[k,settingsForm.elements[k].value]));
  payload.offerAutoplay=settingsForm.elements.offerAutoplay.checked;
  payload.offerSeconds=Number(settingsForm.elements.offerSeconds.value);
  payload.offer=[...q('#offer-items').children].map(row=>({
   key:row.dataset.key,visible:row.querySelector('input').checked,
   name:row.querySelector('input:not([type=checkbox])').value,text:row.querySelector('textarea').value
  }));
  applySettings(await send('/api/admin/settings','PUT',{revision:settingsRev,settings:payload}),true);await loadFacebookTarget();
  settingMessage(settingsStatus,'Ustawienia zapisane. Odśwież stronę, aby zobaczyć zmiany.');
 }catch(e){if(!e.session)settingMessage(settingsStatus,e.message,true)}finally{button.disabled=false}
};
q('#settings-refresh').onclick=async e=>{
 const button=e.currentTarget;button.disabled=true;
 try{applySettings(await api('/api/admin/settings'),true);await loadFacebookTarget();settingMessage(settingsStatus,'Wczytano ostatni zapis.')}
 catch(e){if(!e.session)settingMessage(settingsStatus,e.message,true)}finally{button.disabled=false}
};
const fbBox=q('#facebook-photos'), fbCount=q('#facebook-count'), fbResult=q('#facebook-result');
const chosen=()=>[...fbBox.querySelectorAll('input:checked')].map(x=>Number(x.value));
function facebookCount(){
 renderPost();
 const ids=chosen();fbCount.textContent='Wybrano '+ids.length+' / 6';
 fbBox.querySelectorAll('input').forEach(x=>{x.disabled=!x.checked&&ids.length>=6});
}
let libraryVersion=0;
function addLibrary(images){
 for(const item of images){
  if(fbBox.querySelector('input[value="'+item.id+'"]'))continue;
  const c=el('label','','photo facebook-photo'),im=el('img'),check=el('input');
  check.type='checkbox';check.name='photo';check.value=item.id;
  im.src=item.src+'?size=small';im.alt='';im.loading='lazy';
  c.append(im,check,el('span',(cats[item.category]||'Galeria')+' · '+(item.title||item.alt||'zdjęcie')+' (#'+item.id+')'));fbBox.append(c);
 }
}
async function loadFacebookGallery(){
 const version=++libraryVersion,ids=chosen(),search=q('#library-search'),next=q('#library-next');
 let before='';
 const load=async()=>{
  const params=new URLSearchParams({before,q:search.value});
  const result=await api('/api/admin/library?'+params);
  if(version!==libraryVersion)return;
  if(!before){
   const keep=ids.length?(await api('/api/admin/library?ids='+ids.join(','))).items:[];
   if(version!==libraryVersion)return;
   fbBox.replaceChildren();
   for(const id of ids){
    const row=keep.find(x=>x.id===id);if(!row)continue;
    addLibrary([row]);fbBox.lastChild.querySelector('input').checked=true;
   }
  }
  addLibrary(result.items);
  if(!result.items.length)fbBox.append(el('p','Brak zdjęć dla tego wyboru.'));
  before=result.next;next.hidden=!before;facebookCount();
 };
 next.onclick=()=>busy(next,load);await load();
}
q('#library-search').onchange=()=>loadFacebookGallery().catch(e=>flash(e.message,true));
fbBox.onchange=e=>{
 if(e.target.checked)fbBox.append(e.target.closest('label'));
 facebookCount();
};
q('#facebook-refresh').onclick=async e=>{
 const button=e.currentTarget;button.disabled=true;
 try{await loadFacebookGallery();settingMessage(facebookStatus,'Lista zdjęć odświeżona.')}
 catch(e){if(!e.session)settingMessage(facebookStatus,e.message,true)}finally{button.disabled=false}
};
const fbState=q('#facebook-connection'), fbGalleryState=q('#facebook-gallery-state'), fbUpload=q('#facebook-upload');
let fbTarget=null,fbConnectionMessage='',fbTargetRequest=0;
async function loadFacebookTarget(){
 const request=++fbTargetRequest;
 try{
  const target=await api('/api/admin/facebook/publish');
  if(request!==fbTargetRequest)return;
  fbTarget=target;
  const label='Facebook: '+target.pageName+' (ID '+target.pageId+')';
  fbState.textContent=label;
  fbConnectionMessage=label+'.';
  q('#facebook-upload-label').textContent='Opublikuj też na Facebooku: '+target.pageName;
  q('button[type="submit"]',facebookForm).disabled=false;
  if(!facebookForm.elements.message.value.trim())facebookForm.elements.message.value=fbTarget.postPrefix;
  if(!form.elements.facebookCaption.value.trim())form.elements.facebookCaption.value=fbTarget.postPrefix;
 }catch(e){
  if(request!==fbTargetRequest)return;
  fbTarget=null;
  q('button[type="submit"]',facebookForm).disabled=true;
  const note=e.message||'Nie można teraz sprawdzić Facebooka.';
  fbState.textContent=note;fbConnectionMessage=note+' Nadal możesz dodawać zdjęcia do galerii.';
 }
 syncDestination();
}
function showUploadCaption(){
 const checked=form.elements.publishFacebook.checked;
 q('#facebook-upload-caption').hidden=!checked;
 form.elements.facebookCaption.required=checked;
 form.elements.facebookCaption.minLength=checked?3:0;
 const id=q('#destination').value;
 if(!uploadButton.dataset.phase)uploadButton.textContent=checked?'Dodaj i opublikuj na Facebooku':id==='inspiration'?'Dodaj inspirację':id==='new'?'Zapisz szkic realizacji':id?'Dodaj zdjęcia do realizacji':'Dodaj do galerii';
}
form.elements.publishFacebook.onchange=showUploadCaption;
const sendFacebook=(target,ids,caption)=>send('/api/admin/facebook/publish','POST',{pageId:target.pageId,photoIds:ids,message:caption});
function publicationResult(box,data){
 box.replaceChildren();
 box.append(el('span',data.duplicate?'Już opublikowano':'Opublikowano','tag'),el('h3',data.pageName));
 if(data.permalink){const a=el('a','Otwórz post na Facebooku','secondary');a.href=data.permalink;a.target='_blank';a.rel='noopener noreferrer';box.append(a)}
 box.hidden=false;
}
facebookForm.onsubmit=async e=>{
 e.preventDefault();const b=q('button[type="submit"]',facebookForm);fbResult.hidden=true;
 const target=fbTarget,ids=chosen(),caption=facebookForm.elements.message.value.trim();
 if(!target||!ids.length||caption.length<3){settingMessage(facebookStatus,'Sprawdź połączenie, zaznacz zdjęcia i dodaj opis.',true);return}
 b.disabled=true;settingMessage(facebookStatus,'Publikuję jeden post…');
 try{
  const data=await sendFacebook(target,ids,caption);publicationResult(fbResult,data);
  settingMessage(facebookStatus,data.duplicate?'Ta partia była już opublikowana. Nie utworzono duplikatu.':'Post opublikowany.');
 }catch(e){if(!e.session)settingMessage(facebookStatus,e.message,true)}finally{b.disabled=!fbTarget}
};

const workForm=q('#workshop-form'), workRemove=q('#workshop-remove'), workPreview=q('#workshop-preview'), workStatus=q('#workshop-status');
function showWorkshop(photo){workPreview.hidden=!photo;workRemove.hidden=!photo;if(photo){workPreview.src='/api/workshop-photo?v='+encodeURIComponent(photo.version);workPreview.alt=photo.alt;workForm.elements.alt.value=photo.alt;}else{workPreview.removeAttribute('src');workPreview.alt='';workForm.elements.alt.value='';}}
async function loadWorkshop(){showWorkshop((await api('/api/admin/workshop-photo')).photo);}
workForm.onsubmit=e=>{e.preventDefault();const button=q('button[type=submit]',workForm);busy(button,async()=>{const f=workForm.elements.photo.files[0];if(!f)return;const data=new FormData();data.append('photo',await compressed(f),'pracownia.jpg');data.append('alt',workForm.elements.alt.value.trim());const r=await api('/api/admin/workshop-photo',{method:'POST',body:data});workForm.reset();showWorkshop(r.photo);workStatus.textContent='Zdjęcie jest już widoczne na stronie.';});};
workRemove.onclick=()=>{if(checkDelete('zdjęcie pracowni'))busy(workRemove,async()=>{await api('/api/admin/workshop-photo',{method:'DELETE'});workForm.reset();showWorkshop(null);workStatus.textContent='Usunięto zdjęcie. Na stronie wrócił rysunek.';});};

facebookForm.elements.message.oninput=renderPost;
q('#period').onchange=()=>report().catch(e=>flash(e.message,true));
q('#save-draft').onclick=e=>busy(e.currentTarget,async()=>{
 await send('/api/admin/drafts','POST',{ids:chosen(),message:facebookForm.elements.message.value});
 await postHistory();flash('Zapisano szkic bez publikowania.');
});
q('#suggest').onclick=suggest;
function changePhotos(b,action,ids,alt){
 if(!ids.length)return flash('Zaznacz zdjęcia.',true);
 if(!['describe','describe-inspiration'].includes(action)&&!confirm(action==='restore'?'Zdjęcia wrócą do pierwotnej realizacji lub jako pojedyncze zdjęcia. Mogą być publiczne. Przywrócić '+ids.length+'?':'Potwierdzić zmianę dla zdjęć: '+ids.length+'?'))return;
 busy(b,async()=>{
  const result=await send('/api/admin/media','PUT',{action,ids,alt,category:q('#move-category').value});
  await loadGallery();flash('Zmieniono zdjęcia: '+result.changed+' z '+ids.length+'.',result.changed!==ids.length);
  if(!q('#galeria').hidden&&!q('#gallery-library').hidden){
   const current=q('#gallery-list [data-photo="'+ids[0]+'"] .portfolio-edit-description');
   (current||gallerySearch).focus();
  }
 });
}
Object.entries(cats).forEach(([k,v])=>q('#move-category').add(new Option(v,k)));
q('#trash').onchange=()=>{setPortfolioView('all');renderGallery()};
for(const btn of [q('#archive'),q('#move')])btn.onclick=()=>changePhotos(btn,btn.id==='move'?'move':q('#trash').checked?'restore':'archive',[...document.querySelectorAll('#gallery-list input:checked')].map(x=>Number(x.value)));
let meetingPicks=[],meetingBus,historyFocus,calendarDraft;
form.addEventListener('change',saveUploadDraft);
form.elements.projectTitle.addEventListener('input',saveUploadDraft);
form.elements.inspirationDescription.addEventListener('input',saveUploadDraft);
function saveUploadDraft(){
 try{sessionStorage.setItem('viki.form',JSON.stringify({category:form.elements.category.value,destination:q('#destination').value,title:form.elements.projectTitle.value,inspirationDescription:form.elements.inspirationDescription.value}))}catch{}
}
q('#upload-category').onchange=()=>{form.elements.publishFacebook.checked=false;refreshDestinations()};
q('#destination').onchange=()=>{form.elements.publishFacebook.checked=false;syncDestination()};
const guideSteps=[
 ['pulpit','Sprawdź, co jest do zrobienia','Wybierz Tablicę, Plan dnia lub Kalendarz. Liczniki pokazują wybrane sprawy. Nową dodasz przez + Dodaj.','Pokaż nowe zapytania','.desk-count[data-filter="new"]'],
 ['zgloszenia','Dodaj sprawę po rozmowie','Po rozmowie możesz zapisać temat i termin oddzwonienia. Przewodnik niczego nie zapisuje.','Pokaż formularz rozmowy','#manual-case summary'],
 ['galeria','Rozpocznij nową realizację','Wybierz kategorię, a potem zdjęcia. Nowa realizacja zaczyna jako szkic.','Pokaż pole kategorii','#upload-category'],
 ['publikacje','Przygotuj szkic posta','Sprawdź treść posta i zapisz szkic. Ten krok niczego nie publikuje.','Pokaż zapis szkicu','#save-draft'],
 ['opinie','Dodaj opinię klienta','Zacznij od autora i treści. Opinię pokaż dopiero po jej sprawdzeniu i uzyskaniu zgody.','Pokaż formularz opinii','#review-form input'],
 ['statystyki','Sprawdź wybrany okres','Wybierz, ile dni chcesz porównać. W nawiasach zobaczysz wcześniejszy okres.','Pokaż wybór okresu','#period'],
 ['ustawienia','Zmień dostępność pracowni','Tu ustawisz informację o przyjmowaniu zamówień, którą klienci zobaczą przy formularzu.','Pokaż ustawienie dostępności','#settings-form [name=availability]']
];
const guide=q('#guide'),guideOpen=q('#guide-open'),guideResume=q('#guide-resume');
let guiding=false,step=0,focusGuide=false,guideTarget;
function clearGuideTarget(){
 if(guideTarget){guideTarget.classList.remove('guide-target');guideTarget=null}
 guideResume.hidden=true;
}
function updateGuide(id){
 clearGuideTarget();
 step=Math.max(0,guideSteps.findIndex(s=>s[0]===id));
 guide.hidden=!guiding;guideOpen.setAttribute('aria-expanded',String(guiding));
 if(!guiding)return;
 q('#guide-step').textContent='Przewodnik · '+(step+1)+' z '+guideSteps.length;
 q('#guide-progress').style.setProperty('--done',100*(step+1)/guideSteps.length+'%');
 q('#guide-title').textContent=guideSteps[step][1];q('#guide-text').textContent=guideSteps[step][2];
 q('#guide-show').textContent=guideSteps[step][3];
 q('#guide-prev').hidden=step===0;
 q('#guide-next').textContent=step===guideSteps.length-1?'Zakończ':'Dalej · '+q('.switch a[href="#'+guideSteps[step+1][0]+'"]').textContent;
 if(focusGuide){q('#guide-title').focus({preventScroll:true});guide.scrollIntoView({block:'nearest'});focusGuide=false}
}
function endGuide(){
 guiding=false;updateGuide(guideSteps[step][0]);guideOpen.focus({preventScroll:true});
}
function revealControl(target){
 if(target.closest('#gallery-author'))showGalleryAuthor(true);
 if(target.closest('#gallery-library'))showGalleryAuthor(false);
 const group=target.closest('[data-settings-page]');if(group)showSettingsGroup(group.dataset.settingsPage);
 const disclosure=target.closest('details');if(disclosure)disclosure.open=true;
 target.focus({preventScroll:true});target.scrollIntoView({block:'center'});
}
document.querySelectorAll('[data-jump]').forEach(control=>{
 control.onclick=()=>busy(control,async()=>{
  await panelReady;
  const target=q(control.dataset.jump);
  if(target?.closest('.panel[hidden]'))return;
  if(!target||target.disabled)throw Error('To pole jest teraz niedostępne.');
  revealControl(target);
 });
});
guideOpen.onclick=()=>{if(guiding)return endGuide();guiding=true;focusGuide=true;updateGuide(guideSteps[step][0])};
guideResume.onclick=()=>{focusGuide=true;updateGuide(guideSteps[step][0])};
q('#guide-show').onclick=e=>busy(e.currentTarget,async()=>{
 const current=guideSteps[step];
 await panelReady;
 if(!guiding||current!==guideSteps[step])return;
 const target=q(current[4]);
 if(!target||target.disabled)throw Error('Nie udało się otworzyć tego miejsca. Spróbuj odświeżyć kartę.');
 clearGuideTarget();guideTarget=target;target.classList.add('guide-target');guideResume.hidden=false;
 revealControl(target);
});
q('#guide-close').onclick=endGuide;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(guide.contains(document.activeElement)||document.activeElement===guideTarget||document.activeElement===guideResume))endGuide()});
function advance(delta){
 if(!guideSteps[step+delta])return endGuide();
 focusGuide=true;location.hash=guideSteps[step+delta][0];
}
q('#guide-prev').onclick=()=>advance(-1);
q('#guide-next').onclick=()=>advance(1);
function isDraft(id){
 return !!id&&id!=='inspiration'&&(id==='new'||!photos.find(x=>x.project?.id===id)?.project.published);
}
function syncDestination(){
 const id=q('#destination').value;
 const target=id&&photos.find(x=>x.project?.id===id)?.project;
 const hint=q('#upload-destination-hint');
 preview.dataset.newProject=String(id==='new');
 hint.dataset.kind=id==='inspiration'?'inspiration':isDraft(id)?'draft':'public';
 hint.hidden=false;
 hint.textContent=target
  ?'Dodajesz do realizacji „'+target.title+'”. '+(target.published?'Zapisane zdjęcia pojawią się w galerii.':'Zdjęcia zostaną w niewidocznym szkicu.')
  :id==='new'?'Jedna realizacja. Szkic zobaczysz tylko w panelu.'
  :id==='inspiration'?'Zdjęcia pojawią się w galerii, w osobnej sekcji „Inspiracje aranżacyjne”. Nie trafią na Facebooka.'
  :'Każde zdjęcie pojawi się od razu jako osobna pozycja w galerii.';
 if(target&&remainingPhotos(id)<6)hint.textContent+=' Możesz jeszcze dodać '+photoCount(remainingPhotos(id))+'.';
 q('#project-name').hidden=id!=='new';
 const publish=form.elements.publishFacebook;
 q('#inspiration-fields').hidden=id!=='inspiration';
 const draft=isDraft(id);
 publish.disabled=!fbTarget||id==='inspiration'||draft;
 fbUpload.hidden=publish.disabled;
 if(publish.disabled)publish.checked=false;
 fbGalleryState.hidden=id==='inspiration';
 fbGalleryState.textContent=fbTarget&&draft?'Szkic nie trafia na Facebooka. Po opublikowaniu realizacji możesz użyć jej zdjęć w zakładce Publikacje.':fbConnectionMessage;
 showUploadCaption();
}
function refreshDestinations(){
 const select=q('#destination'),prev=select.value;
 select.length=3;
 const projects=photos.filter(x=>x.category===form.elements.category.value&&x.project?.position===0&&!x.archivedAt&&!x.project.archivedAt).map(x=>x.project);
 const titles=new Map();
 for(const p of projects)titles.set(p.title,(titles.get(p.title)||0)+1);
 for(const p of projects){
  const distinguishing=titles.get(p.title)>1?' · '+p.slug.slice(-5):'';
  const full=remainingPhotos(p.id)<=0;
  const option=new Option(p.title+(p.published?' · na stronie':' · szkic')+distinguishing+(full?' · limit 60 zdjęć':''),p.id);
  option.disabled=full;select.add(option);
 }
 select.value=[...select.options].some(o=>o.value===prev&&!o.disabled)?prev:'new';
 syncDestination();
}
function editor(item){
 if(item.project?.archivedAt)return;
 const remove=[];
 const p=item.project||{},dlg=el('dialog','','project-editor'),f=el('form');
 const title=field('title','Tytuł','text',p.title||cats[item.category],100);
 const close=button('Zamknij','secondary'),save=el('button','Zapisz realizację');
 const advanced=el('details'),list=el('div'),choices=el('details'),note=el('p');
 note.setAttribute('role','status');
 const check=el('label','Widoczna w galerii','check'),published=el('input');
 published.type='checkbox';published.checked=!!p.published;check.prepend(published);
 dlg.setAttribute('aria-label','Edycja realizacji');close.onclick=()=>dlg.close();
 dlg.onclose=()=>dlg.remove();
 advanced.append(el('summary','Opis i szczegóły'));
 const featured=el('input'),pick=el('label','Wyróżnij na wizytówce','check');
 featured.type='checkbox';featured.checked=!!p.featured;pick.prepend(featured);advanced.append(pick);
 const featuredHome=el('input'),homePick=el('label','Pokaż na stronie głównej','check');
 featuredHome.type='checkbox';featuredHome.checked=!!p.featuredHome;homePick.prepend(featuredHome);
 advanced.append(homePick,el('p','Na głównej widać do trzech zaznaczonych realizacji, tylko opublikowanych.','hint'));
 for(const [key,label,max] of [['summary','Krótki opis',240],['description','Pełny opis',2000],['town','Miejscowość',80],['year','Rok',4],['colors','Kolory',160],['style','Styl',120],['layout','Układ',160],['materials','Materiały',300],['accessories','Akcesoria',300],['fronts','Fronty',160],['top','Blat',160],['tags','Tagi',200],['seoTitle','Tytuł SEO',80],['seoDescription','Opis SEO',180]]){
  const l=field(key,label,max>200?'textarea':'text',p[key]||'',max);
  l.lastChild.required=false;advanced.append(l);
 }
 const selected=p.id?[...projectGroups.get(p.id)]:[item];
 const points=(p.points||[]).map(x=>({...x})),details=el('details'),compare=el('select'),left=el('select'),right=el('select'),target=el('select'),canvas=el('img');
 const scene=el('div','','project-pin-scene'),photoButton=button('','project-pin-image'),markers=el('div','','project-pins');
 const editPoint=el('div','','project-pin-edit'),pointField=el('label'),pointTitle=el('span'),pointText=el('input');
 const deletePoint=button('Usuń punkt','secondary'),pointStatus=el('p','','hint');
 pointStatus.setAttribute('role','status');
 pointText.type='text';pointText.maxLength=120;pointText.placeholder='Np. frezowany uchwyt';
 pointField.append(pointTitle,pointText);editPoint.append(pointField,deletePoint);
 editPoint.hidden=true;
 photoButton.setAttribute('aria-label','Dodaj punkt na zdjęciu');
 photoButton.append(canvas);scene.append(photoButton,markers);
 let active=null,draft=null;
 const currentPhoto=()=>Number(target.value);
 details.append(el('summary','Detale i porównanie'));
 for(const label of ['Bez porównania','Przed i po','Projekt i realizacja','Otwarta i zamknięta','Światło włączone i wyłączone'])compare.add(new Option(label,label));
 compare.setAttribute('aria-label','Rodzaj porównania');
 if(p.compare)compare.value=p.compare.label;
 for(const [x,text] of [[left,'Po lewej'],[right,'Po prawej'],[target,'Zdjęcie z detalami']]){
  const l=el('label',text);l.append(x);details.append(l);
 }
 details.insertBefore(compare,left.parentElement);
 compare.onchange=()=>{
  left.parentElement.hidden=right.parentElement.hidden=compare.selectedIndex===0;
  if(left.value===right.value&&right.length>1)right.selectedIndex=left.selectedIndex===0?1:0;
 };
 compare.onchange();
 canvas.className='detail-target';canvas.alt='Podgląd zdjęcia do oznaczenia';
 function shownPoints(){
  return (draft?[...points,draft]:points).filter(x=>x.photo===currentPhoto());
 }
 function renderPins(){
  markers.replaceChildren();
  shownPoints().forEach((point,i)=>{
   const pin=button(String(i+1),'project-pin');
   pin.style.setProperty('--pin-x',point.x+'%');pin.style.setProperty('--pin-y',point.y+'%');
   pin.setAttribute('aria-label','Edytuj punkt '+(i+1)+(point.label?': '+point.label:''));
   pin.setAttribute('aria-pressed',String(point===active));
   pin.onclick=()=>{
    if(point!==draft)draft=null;
    active=point;pointStatus.textContent='';renderPins();showPoint(true);
   };
   markers.append(pin);
  });
 }
 function showPoint(focus=false){
  const n=shownPoints().indexOf(active);
  editPoint.hidden=n<0;
  if(n<0)return;
  pointTitle.textContent='Opis punktu '+(n+1);
  pointText.value=active.label;
  if(focus){pointText.focus({preventScroll:true});pointText.scrollIntoView({block:'nearest'});}
 }
 function renderPoints(){
  const photo=selected.find(x=>x.id===currentPhoto());
  if(photo&&canvas.getAttribute('src')!==photo.src)canvas.src=photo.src;
  renderPins();showPoint();
 }
 target.onchange=()=>{active=draft=null;pointStatus.textContent='';renderPoints()};
 photoButton.onclick=e=>{
  const r=canvas.getBoundingClientRect();
  if(!canvas.naturalWidth||!r.width||!r.height){pointStatus.textContent='Poczekaj, aż zdjęcie się wczyta.';return}
  if(!draft&&points.filter(p=>selected.some(a=>a.id===p.photo)).length>=24){pointStatus.textContent='Możesz oznaczyć maksymalnie 24 detale na realizację.';return}
  const percent=n=>Math.min(100,Math.max(0,n*100));
  const x=e.detail?percent((e.clientX-r.left)/r.width):50;
  const y=e.detail?percent((e.clientY-r.top)/r.height):50;
  active=draft={photo:currentPhoto(),x,y,label:''};pointStatus.textContent='';
  renderPins();showPoint(true);
 };
 pointText.oninput=()=>{
  active.label=pointText.value;
  if(active===draft&&active.label.trim()){points.push(draft);draft=null;}
  const n=shownPoints().indexOf(active);
  markers.children[n]?.setAttribute('aria-label','Edytuj punkt '+(n+1)+(active.label.trim()?': '+active.label.trim():''));
  pointStatus.textContent='';
 };
 pointText.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();markers.children[shownPoints().indexOf(active)]?.focus()}
 };
 deletePoint.onclick=()=>{
  if(active===draft)draft=null;else points.splice(points.indexOf(active),1);
  active=null;pointStatus.textContent='Usunięto punkt z edycji. Zapisz realizację, aby zachować zmianę.';
  renderPins();showPoint();photoButton.focus();
 };
 details.append(el('p','Dotknij miejsca na zdjęciu, aby dodać punkt. Wybierz numer, aby edytować opis.','hint'),scene,editPoint,pointStatus);
 function draw(){
  for(const [s,id] of [[left,p.compare?.left],[right,p.compare?.right],[target,null]]){
   const keep=s.value||String(id);
   s.replaceChildren();
   selected.forEach((a,i)=>s.add(new Option('Zdjęcie '+(i+1)+' · #'+a.id,a.id)));
   if(selected.some(x=>String(x.id)===keep))s.value=keep;
  }
  renderPoints();
  list.replaceChildren();
  total.textContent=photoCount(selected.length)+' · '+cats[item.category];
  showVisibility();
  for(const field of choices.querySelectorAll('input'))field.disabled=field.checked?selected.length===1:selected.length>=projectLimit;
  selected.forEach((photo,i)=>{
   const row=el('div','','project-row'),im=galleryThumb(photo),tools=el('div','','project-order');
   row.dataset.photo=photo.id;row.tabIndex=-1;
   row.setAttribute('role','group');row.setAttribute('aria-label','Zdjęcie '+(i+1)+' z '+selected.length);
   im.alt=photo.alt||'Zdjęcie '+(i+1);
   row.append(im);
   function move(to,control){
    selected.splice(i,1);selected.splice(to,0,photo);draw();
    const moved=list.children[to],next=moved.querySelector('[data-move="'+control+'"]:enabled');
    (next||moved).focus({preventScroll:true});moved.scrollIntoView({block:'nearest'});
    orderStatus.textContent=to?'Zdjęcie '+(i+1)+' ma teraz pozycję '+(to+1)+'.':'Zdjęcie '+(i+1)+' jest teraz okładką.';
   }
   if(!i)row.append(el('strong','Okładka','project-cover'));
   else{
    const cover=button('Ustaw jako okładkę','secondary project-use-cover');
    cover.setAttribute('aria-label','Ustaw jako okładkę zdjęcie '+(i+1));cover.onclick=()=>move(0,'cover');
    row.append(cover);
   }
   if(selected.length>1){
    for(const [label,to,icon] of [['W górę',i-1,'up'],['W dół',i+1,'down']]){
     const b=button(label,'secondary project-step');
     b.setAttribute('aria-label',label+' · zdjęcie '+(i+1));b.title=label;b.prepend(galleryIcon(icon));b.dataset.move=icon;
     b.disabled=to<0||to>=selected.length;b.onclick=()=>move(to,icon);tools.append(b);
    }
    if(p.id&&photo.project){
     const drop=button('Do kosza','secondary project-step');
     drop.setAttribute('aria-label','Do kosza · zdjęcie '+(i+1));drop.title='Do kosza';drop.prepend(galleryIcon('trash'));
     drop.onclick=()=>{
      if(!confirm('Po zapisaniu zdjęcie trafi do kosza. Usuniemy jego punkty, powiązane porównanie i wybór okładki strony. Pierwsze ujęcie będzie okładką projektu. Sprawdź szkice postów. Opublikowane posty pozostaną bez zmian.'))return;
      if([left.value,right.value].includes(String(photo.id))){compare.selectedIndex=0;compare.onchange()}
      remove.push(photo.id);selected.splice(i,1);draw();
      list.children[Math.min(i,selected.length-1)].focus();
      orderStatus.textContent='Zdjęcie trafi do kosza po zapisaniu realizacji.';
     };
     tools.append(drop);
    }
    row.append(tools);
   }
   list.append(row);
  });
 }
 choices.append(el('summary','Dołącz starsze zdjęcia z tej kategorii'));
 for(const x of photos.filter(x=>!x.archivedAt&&!x.project&&x!==item&&x.category===item.category&&!/^zdjęcie przykładowe:/i.test(x.alt))){
  const l=el('label','#'+x.id,'check'),c=el('input'),im=galleryThumb(x);
  im.alt=x.alt;c.type='checkbox';
  c.onchange=()=>{if(c.checked)selected.push(x);else selected.splice(selected.indexOf(x),1);draw()};
  l.append(im,c);choices.append(l);
 }
 const head=el('div','','project-head'),heading=el('div'),total=el('p');
 heading.append(el('h2',p.id?'Edycja realizacji':'Utwórz realizację'),total);
 head.append(heading,close);
 const orderStatus=el('p','','visually-hidden');orderStatus.setAttribute('role','status');
 const visibility=el('small');visibility.id='project-visibility';published.setAttribute('aria-describedby',visibility.id);
 const footer=el('div','','project-save'),saveHint=el('span');
 const showVisibility=()=>{
  visibility.textContent=published.checked?'Po zapisie klienci zobaczą tę realizację.'
   :p.published||selected.some(photo=>!photo.project)?'Po zapisie zdjęcia znikną ze strony i pozostaną w szkicu.'
   :'Szkic widzisz tylko w panelu.';
  saveHint.textContent=published.checked?'Na stronie':'Szkic';
  saveHint.prepend(galleryIcon(published.checked?'public':'draft'));
 };
 published.onchange=showVisibility;
 list.className='project-order-list';title.className='project-title';
 const intro=el('div','','project-order-head');
 intro.append(el('h3','Zdjęcia i kolejność'),el('p','Pierwsze zdjęcie to okładka. Do 60 zdjęć.'));
 f.id='project-edit-form';save.type='submit';save.setAttribute('form',f.id);
 footer.append(note,saveHint,save);
 f.append(title,check,visibility,intro,list,orderStatus);
 if(choices.childElementCount>1)f.append(choices);
 f.append(advanced,details);
 if(p.id){
  const trash=button('Przenieś realizację do kosza','danger');
  trash.onclick=()=>changeProjectArchive(item,trash,false,{dialog:dlg,save,close,note});
  const actions=el('div','','project-trash-actions');actions.append(trash);f.append(actions);
 }
 dlg.append(head,f,footer);document.body.append(dlg);draw();dlg.showModal();
 dlg.oncancel=e=>{if(save.disabled)e.preventDefault()};
 f.onsubmit=async e=>{
  e.preventDefault();
  const invalid=[...points,...(draft?[draft]:[])].find(point=>selected.some(a=>a.id===point.photo)&&!point.label.trim());
  if(invalid){
   details.open=true;target.value=String(invalid.photo);active=invalid;renderPoints();
   pointStatus.textContent='Wpisz opis punktu albo go usuń.';showPoint(true);return;
  }
  if(save.disabled)return;
  save.disabled=close.disabled=true;
  try{
   await send('/api/admin/projects','POST',{...Object.fromEntries(new FormData(f)),category:item.category,id:p.id,revision:p.revision,remove,points:points.filter(x=>selected.some(a=>a.id===x.photo)).map(x=>({...x,label:x.label.trim()})),compare:compare.selectedIndex?{label:compare.value,left:Number(left.value),right:Number(right.value)}:null,featured:featured.checked,featuredHome:featuredHome.checked,published:published.checked,ids:selected.map(x=>x.id)});
   dlg.close();
   if(p.id&&(portfolioView==='draft'||portfolioView==='public'))setPortfolioView(published.checked?'public':'draft');
   await loadGallery();flash('Zapisano realizację.');
   if(!q('#galeria').hidden&&!q('#gallery-library').hidden){
    const card=[...q('#gallery-list').querySelectorAll('[data-project]')].find(node=>node.dataset.project===p.id);
    (card?.querySelector('.portfolio-open')||gallerySearch).focus();
   }
  }catch(err){if(dlg.open)note.textContent=err.message;else flash('Zapisano. Odśwież panel.',true)}
  finally{save.disabled=close.disabled=false}
 };
}

function manualCase(onSaved){
 const box=el('details'),f=el('form'),source=el('select'),save=el('button','Zapisz sprawę'),msg=el('p');
 box.id='manual-case';
 source.name='source';source.setAttribute('aria-label','Źródło kontaktu');
 for(const label of ['Polecenie','Telefon','Formularz','Facebook','Google','Instagram','Inne'])source.add(new Option(label,label));
 box.append(el('summary','Dodaj sprawę po rozmowie'),f);
 const town=field('town','Miejscowość','text','',100);town.lastChild.required=false;
 const reminder=field('reminder','Oddzwoń w dniu (opcjonalnie)','date');reminder.lastChild.required=false;
 const category=el('select');category.name='category';category.setAttribute('aria-label','Rodzaj zabudowy');
 category.add(new Option('Rodzaj zabudowy (opcjonalnie)',''));
 for(const [id,title] of Object.entries(cats))category.add(new Option(title,id));
 f.append(field('name','Klient','text','',90),field('phone','Telefon','tel','',30),town,category,source,reminder,field('message','Temat rozmowy','textarea','',1500),save,msg);
 msg.setAttribute('role','status');
 const id=crypto.randomUUID();
 f.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;msg.textContent='';
  try{
   const data={...Object.fromEntries(new FormData(f)),id};
   let result=await send('/api/admin/manual','POST',data);
   if(result.matches){
    const selected=prompt('Ten numer już występuje. Podaj numer klienta albo 0 dla nowego.\n'+result.matches.map((x,i)=>(i+1)+'. '+x.name).join('\n'));
    if(!selected||!/^\d+$/.test(selected)||Number(selected)>result.matches.length)return;
    data.customer=Number(selected)?result.matches[Number(selected)-1].customer:'new';
    result=await send('/api/admin/manual','POST',data);
   }
   if(onSaved)onSaved();else{
    box.replaceWith(manualCase());
    historyFocus=result.id;
    try{await loadInbox()}catch(err){
     if(!err.session)flash('Sprawa zapisana. Nie udało się odświeżyć listy. Użyj przycisku „Odśwież”.',true);
     return;
    }
   }
   flash('Dodano sprawę bez wysyłania powiadomień.');
  }catch(err){msg.textContent=err.message}finally{save.disabled=false}
 };
 return box;
}
function inboxTools(box,previous){
 const search=el('input'),status=el('select'),order=el('select'),summary=el('p','','inbox-result'),list=[];
 search.type='search';search.placeholder='Szukaj w zgłoszeniach';search.setAttribute('aria-label',search.placeholder);
 status.setAttribute('aria-label','Filtr statusu');order.setAttribute('aria-label','Sortowanie');
 status.add(new Option('Aktywne',''));
 for(const name of workStatuses())status.add(new Option(name,name));
 status.add(new Option('Archiwum','archive'));
 order.add(new Option('Od najnowszych','desc'));order.add(new Option('Od najstarszych','asc'));
 const filters=el('div','','inbox-quick-filters'),toolbar=el('div','','inbox-toolbar'),detailsRow=el('div','','inbox-filter-fields');
 filters.setAttribute('role','group');filters.setAttribute('aria-label','Szybkie filtry zapytań');
 summary.setAttribute('role','status');
 const shortcuts=[['Aktywne',''],['Nowe','Nowe'],['Do kontaktu','Do kontaktu'],['Zamknięte','Zamknięte'],['Archiwum','archive']].map(([label,mode])=>{
  const shortcut=button(label,'secondary');
  shortcut.onclick=()=>{status.value=mode;update()};
  filters.append(shortcut);return {shortcut,mode};
 });
 const reset=button('Wyczyść filtry','secondary inbox-reset');
 reset.onclick=()=>{search.value='';status.value='';order.value='desc';update();search.focus()};
 const labelField=(title,input)=>{const label=el('label',title);label.append(input);return label};
 const advanced=el('details','','inbox-options'),caption=el('summary','Status i kolejność');
 advanced.open=!matchMedia('(max-width:620px)').matches;
 if(previous){
  search.value=previous.querySelector('input').value;
  const selects=previous.querySelectorAll('select');
  status.value=selects[0].value;order.value=selects[1].value;
  advanced.open=previous.querySelector('details').open;
 }
 detailsRow.append(labelField('Filtr statusu',status),labelField('Sortowanie',order));
 advanced.append(caption,detailsRow);
 toolbar.append(filters,search,advanced,reset,summary);
 const results=el('div','','inbox-results');
 const matches=(item,s,mode)=>(mode==='archive'?item.archived:!item.archived&&(mode?mode===(item.status||'Nowe'):(item.status||'Nowe')!=='Zamknięte'))&&
 [item.name,item.phone,item.town,item.message,item.email,item.notes,item.category,item.source,item.meta?.priority,item.meta?.reason].join(' ').toLowerCase().includes(s);
 let sortedBy='',sortedCount=-1;
 function update(){
  const s=search.value.toLowerCase().trim();
  for(const {shortcut,mode} of shortcuts)shortcut.setAttribute('aria-pressed',String(status.value===mode));
  reset.hidden=!search.value&&!status.value&&order.value==='desc';
  caption.textContent=[!shortcuts.some(x=>x.mode===status.value)&&status.value,order.value==='asc'&&'Od najstarszych'].filter(Boolean).join(' · ')||'Status i kolejność';
  if(sortedBy!==order.value||sortedCount!==list.length){
   list.sort((a,b)=>(a.time-b.time)*(order.value==='asc'?1:-1));
   results.replaceChildren(...list.map(row=>row.card));
   sortedBy=order.value;sortedCount=list.length;
  }
  let n=0;
  for(const {card,item} of list){
   card.hidden=!matches(item,s,status.value);
   if(!card.hidden)n++;
  }
  q('#inbox-count').textContent='Wczytano: '+list.length;
  summary.textContent=!list.length?'Tu pojawią się zapytania ze strony i sprawy dodane po rozmowie.':
   n?'Widoczne: '+n+' z '+list.length+' wczytanych':'Brak wyników w tym widoku. Sprawdź filtry lub wczytaj starsze wpisy, jeśli są dostępne.';
 }
 search.oninput=status.onchange=order.onchange=update;
 const download=button('Eksport widocznych do JSON','secondary');
 download.onclick=()=>{
  if(confirm('Pobrać dane osobowe i notatki bez plików? Zapisz je w bezpiecznym miejscu.'))
   downloadFile(JSON.stringify(list.filter(r=>!r.card.hidden).map(r=>r.item),null,2),'zapytania.json','application/json');
 };
 const csv=button('Eksport CSV ze wszystkich stron','secondary');
 csv.onclick=()=>busy(csv,async()=>{
  if(!confirm('Pobrać dane kontaktowe i wartości spraw zgodne z filtrem? Zapisz plik w bezpiecznym miejscu.'))return;
  const term=search.value.trim().toLowerCase(),mode=status.value,asc=order.value==='asc';
  const lines=[],cell=x=>{let v=String(x??'').replace(/[\r\n]+/g,' ');return '"'+(/^\s*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"'};
  let bytes=0;
  for(const path of ['/api/admin/inquiries-v2','/api/admin/inbox']){
   let cursor='';
   for(let page=0;;page++){
    if(page>=200)throw Error('Przekroczono limit 20 000 spraw w źródle. Eksport przerwany.');
    const rows=await api(path+cursor);
    for(const x of rows.filter(x=>matches(x,term,mode))){
     const time=typeof x.created_at==='number'?x.created_at:Date.parse(x.created_at.replace(' ','T')+'Z');
     const line=[new Date(time).toISOString(),x.name,x.phone,x.email,x.town,x.category,x.source,x.status||'Nowe',x.meta?.quote,x.meta?.order,x.message].map(cell).join(';');
     bytes+=new TextEncoder().encode(line).length+2;
     if(bytes>10000000)throw Error('Ponad 10 MB. Zawęź filtr.');
     lines.push({time,line});
    }
    if(rows.length<100)break;
    const last=rows.at(-1);
    cursor='?'+new URLSearchParams(typeof last.id==='number'?{before:last.id}:{before:last.created_at,cursor:last.id});
   }
  }
  lines.sort((a,b)=>(a.time-b.time)*(asc?1:-1));
  downloadFile('\uFEFFData UTC;Klient;Telefon;Email;Miejscowość;Kategoria;Źródło;Status;Wycena PLN;Zamówienie PLN;Temat\r\n'+lines.map(x=>x.line).join('\r\n'),'sprawy.csv','text/csv;charset=utf-8');
 });
 const exports=el('details');exports.append(el('summary','Eksport danych'),download,csv);
 box.append(toolbar,results,exports);
 function refresh(){
  update();
  if(historyFocus){
   const found=list.find(x=>x.item.id===historyFocus);
   const draft=calendarDraft;
   historyFocus=null;calendarDraft=null;
   if(found){
    const {item,card,openCase}=found;
    if(item.archived){status.value='archive';update()}
    else if(item.status==='Zamknięte'&&!status.value){status.value='Zamknięte';update()}
    const open=card.querySelector('.inbox-open-case');
    card.scrollIntoView({block:'start'});open.focus({preventScroll:true});
    if(draft?.id===item.id&&!item.meeting?.date&&!item.archived&&!['Zakończone','Zamknięte'].includes(item.status))openCase(draft.day);
    else{
     if(draft)flash('Sprawdź aktualny stan sprawy. Nie wpisano nowej daty.',true);
     openCase();
    }
   }
   else flash('Zgłoszenie jest już niedostępne.',true);
  }
 }
 return {update:refresh,focusFilter:()=>search.focus({preventScroll:true}),remove:card=>{
  const index=list.findIndex(row=>row.card===card);if(index>=0)list.splice(index,1);refresh();
 },register:(card,item,openCase)=>list.push({card,item,openCase,time:typeof item.created_at==='number'?item.created_at:Date.parse(item.created_at.replace(' ','T')+'Z')})};
}
function workStatuses(){return ['Nowe','Do kontaktu','W trakcie rozmowy','Umówiony pomiar','Przygotowywana wycena','Wysłana wycena','W realizacji','Zakończone','Zamknięte']}
function downloadFile(data,name,type){
 const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function appointment(item,m){
 const start=m.date.replaceAll('-','')+'T'+m.time.replace(':','')+'00';
 const end=new Date(Date.parse(m.date+'T'+m.time+'Z')+m.duration*60000).toISOString().slice(0,19).replace(/[-:]/g,'');
 const location=[m.town,m.address].filter(Boolean).join(', ');
 const text='Pomiar mebli',ics=button('Pobierz ICS','secondary'),google=button('Przygotuj w Google','secondary');
 const esc=x=>x.replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
 ics.onclick=()=>{
  const stamp=new Date().toISOString().split('.')[0].replace(/[-:]/g,'')+'Z';
  const host=(location.hostname||'vikimeble.local').replace(/[^a-z0-9.-]/gi,'');
  downloadFile([
   'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//VikiMeble//PL',
   'BEGIN:VTIMEZONE','TZID:Europe/Warsaw',
   'BEGIN:STANDARD','DTSTART:19701025T030000','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','TZOFFSETFROM:+0200','TZOFFSETTO:+0100','TZNAME:CET','END:STANDARD',
   'BEGIN:DAYLIGHT','DTSTART:19700329T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','TZOFFSETFROM:+0100','TZOFFSETTO:+0200','TZNAME:CEST','END:DAYLIGHT',
   'END:VTIMEZONE',
   'BEGIN:VEVENT','UID:'+item.id+'@'+host,'DTSTAMP:'+stamp,'DTSTART;TZID=Europe/Warsaw:'+start,'DTEND;TZID=Europe/Warsaw:'+end,'SUMMARY:'+text,'LOCATION:'+esc(location),'DESCRIPTION:'+esc(m.description),'END:VEVENT','END:VCALENDAR',''
  ].join('\r\n'),'pomiar.ics','text/calendar');
 };
 google.onclick=()=>{
  if(confirm('Przekazać termin, lokalizację i opis pomiaru do Kalendarza Google?'))
   window.open('https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text,location,details:m.description,dates:start+'/'+end,ctz:'Europe/Warsaw'}),'_blank','noopener');
 };
 const links=el('div','','actions');links.append(ics,google);
 if(location){
  const map=button('Nawiguj','secondary');
  map.onclick=()=>{if(confirm('Przekazać adres do Google Maps?'))window.open('https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(location),'_blank','noopener,noreferrer')};
  links.append(map);
 }
 return links;
}
// Status jest propozycją do chwili zapisu. Ręczny wybór ma pierwszeństwo.
function caseFittings(m){
 return Array.isArray(m.installs)?m.installs:m.install?.date?[{...m.install,id:'legacy'}]:[];
}
function taskFittings(t){
 return Array.isArray(t.installs)?t.installs:t.installDay?[{id:'legacy',date:t.installDay,time:t.installTime,minutes:t.installMinutes,address:t.installAddress,note:t.installNote,state:t.installState}]:[];
}
function caseProgress(item,f,save){
 const fields=f.elements,states=workStatuses(),start=states.indexOf(item.status||states[0]),m=item.meeting;
 const hint=el('p','','case-preview');hint.setAttribute('role','status');save.before(hint);
 let manual=false;
 function update(){
  let next=start;
  if(start<7){
   if(start===0&&fields.reminder.value&&fields.reminder.value!==item.reminder)next=1;
   if(start<2&&fields.contact.value.trim())next=2;
   if(fields.day.value&&fields.time.value){
    const changed=fields.day.value!==m.date||fields.time.value!==m.time||fields.state.value!==(m.state||'');
    if(changed&&!fields.state.value&&start<3)next=3;
    if(changed&&fields.state.value==='Wykonany'&&start<4)next=4;
   }
  }
  const change=f.fittingChange?.();
  if(change?.visit.date&&change.visit.time){
   const {visit,before,all}=change;
   if(start<6&&!visit.state&&(!before||before.state||before.date!==visit.date||before.time!==visit.time))next=6;
   if(start===6&&visit.state==='Wykonany'&&before?.state!=='Wykonany'&&!all.some(x=>!x.state))next=7;
  }
  if(!manual)fields.status.value=states[next];
  hint.textContent=fields.status.value!==states[start]?'Po zapisaniu: '+states[start]+' → '+fields.status.value:'';
 }
 fields.status.addEventListener('input',()=>{manual=true});
 fields.status.addEventListener('change',()=>{manual=true;update()});
 f.addEventListener('input',update);f.addEventListener('change',update);
 return update;
}
function caseSnapshot(i){
 const m=i.meeting,a=i.meta;
 return {id:i.id,status:i.status||'Nowe',notes:i.notes||'',archived:!!i.archived,reminder:i.reminder||'',
  meeting:{installs:caseFittings(m),reminderTime:m.reminderTime||'',reminderNote:m.reminderNote||'',date:m.date||'',time:m.time||'',state:m.state||'',duration:m.duration||60,buffer:m.buffer||0,town:m.town||'',address:m.address||'',description:m.description||''},
  meta:{quote:a.quote||'',order:a.order||'',priority:a.priority||'',reason:a.reason||'',review:!!a.review,contact:''}};
}
function bellIcon(active=false){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 24 24');
 svg.setAttribute('width','20');
 svg.setAttribute('height','20');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 const body=document.createElementNS(ns,'path');
 body.setAttribute('d','M12 3a6 6 0 0 0-6 6v3.6L4.3 15a1 1 0 0 0 .8 1.6h13.8a1 1 0 0 0 .8-1.6L18 12.6V9a6 6 0 0 0-6-6Z');
 body.setAttribute('fill',active?'currentColor':'none');
 body.setAttribute('stroke','currentColor');
 body.setAttribute('stroke-width','1.8');
 body.setAttribute('stroke-linejoin','round');
 const clapper=document.createElementNS(ns,'path');
 clapper.setAttribute('d','M9.5 18.5a2.5 2.5 0 0 0 5 0');
 clapper.setAttribute('fill','none');
 clapper.setAttribute('stroke','currentColor');
 clapper.setAttribute('stroke-width','1.8');
 clapper.setAttribute('stroke-linecap','round');
 svg.append(body,clapper);
 return svg;
}
function shortReminderStamp(date,time){
 if(!date)return '';
 const nowYear=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(new Date()).slice(0,4);
 const parts=date.split('-');
 if(parts.length!==3)return [date,time].filter(Boolean).join(' ');
 const shortDate=parts[0]===nowYear?parts[2]+'.'+parts[1]:parts[2]+'.'+parts[1]+'.'+parts[0];
 return [shortDate,time].filter(Boolean).join(' ');
}
// Shift the calendar day, not the timestamp: Warsaw wall-clock time stays unchanged across DST.
function shiftReminderDay(day,kind){
 const d=new Date(day+'T00:00:00Z');
 if(kind==='month'){
  const originalDay=d.getUTCDate();
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);
  const end=new Date(d);end.setUTCMonth(end.getUTCMonth()+1,0);
  d.setUTCDate(Math.min(originalDay,end.getUTCDate()));
 }else d.setUTCDate(d.getUTCDate()+(kind==='week'?7:1));
 return d.toISOString().slice(0,10);
}
function reminderEditor(date,time){
 const box=el('div','','case-reminder-editor'),label=el('label'),title=el('span'),when=el('input');
 const allDay=el('input'),check=el('label','','check'),quick=el('div','','case-reminder-presets');
 const hint=el('p','Przesunięcie liczy się od wybranej daty lub od dziś, jeśli pole jest puste.','case-reminder-hint');
 const live=el('p','','visually-hidden');live.setAttribute('role','status');
 when.dataset.reminderWhen='';allDay.dataset.reminderAllDay='';allDay.type='checkbox';
 check.append(allDay,el('span','Cały dzień (bez godziny)'));label.append(title,when);
 quick.setAttribute('role','group');quick.setAttribute('aria-label','Szybkie przesunięcie przypomnienia');
 let rememberedTime=time.value||'09:00';
 function reflect(){
  allDay.checked=!!date.value&&!time.value;
  if(time.value)rememberedTime=time.value;
  render(date.value,time.value);
 }
 function render(day,hour){
  when.type=allDay.checked?'date':'datetime-local';
  title.textContent=allDay.checked?'Data przypomnienia':'Data i godzina (w Polsce)';
  when.max=allDay.checked?'9999-12-31':'9999-12-31T23:59';
  when.value=day?(allDay.checked?day:day+'T'+(hour||rememberedTime)):'';
 }
 function sync(){
  const [day='',hour='']=when.value.split('T');
  date.value=day;time.value=allDay.checked?'':hour;
  if(time.value)rememberedTime=time.value;
 }
 when.addEventListener('input',sync);when.addEventListener('change',sync);
 allDay.addEventListener('change',()=>{render(date.value,rememberedTime);sync()});
 // Calendar's + Termin can populate the existing date control after the editor opens.
 date.addEventListener('input',reflect);
 for(const [kind,text] of [['day','+ 1 dzień'],['week','+ Tydzień'],['month','+ Miesiąc']]){
  const b=button(text,'secondary');
  b.onclick=()=>{
   if(when.validity.badInput||when.validity.rangeOverflow){when.reportValidity();return}
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(new Date());
   const [original,selectedTime]=when.value.split('T');
   const result=shiftReminderDay(original||today,kind);
   if(result.length!==10||result>'9999-12-31')return;
   render(result,selectedTime||rememberedTime);
   when.dispatchEvent(new Event('input',{bubbles:true}));
   live.textContent='Nowy termin: '+shortReminderStamp(date.value,time.value);
  };
  quick.append(b);
 }
 reflect();box.append(label,check,quick,hint,live);return box;
}
// Osobny wybór dnia w karcie, bez zmiany daty głównego kalendarza.
function caseDatePicker(input){
 const box=el('div','','case-picker'),bar=el('div','','case-topline'),title=el('strong'),grid=el('div','','case-days');
 const prev=button('‹','secondary'),next=button('›','secondary');
 prev.setAttribute('aria-label','Poprzedni miesiąc');next.setAttribute('aria-label','Następny miesiąc');
 bar.append(prev,title,next);box.append(bar,grid);
 const local=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(new Date());
 let first;
 function reset(){first=new Date((input.value||local).slice(0,7)+'-01T00:00:00Z');draw()}
 function draw(){
  title.textContent=first.toLocaleDateString('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'});
  grid.replaceChildren();
  for(const name of ['Pn','Wt','Śr','Cz','Pt','So','Nd'])grid.append(el('small',name));
  const d=new Date(first);
  while(d.getUTCMonth()===first.getUTCMonth()){
   const key=d.toISOString().slice(0,10),b=button(String(d.getUTCDate()),'secondary');
   if(d.getUTCDate()===1)b.style.gridColumn=String(1+(d.getUTCDay()+6)%7);
   b.setAttribute('aria-pressed',String(key===input.value));
   b.setAttribute('aria-label',d.toLocaleDateString('pl-PL',{timeZone:'UTC',dateStyle:'full'}));
   if(key===local)b.setAttribute('aria-current','date');
   b.onclick=()=>{input.value=key;input.dispatchEvent(new Event('input',{bubbles:true}));grid.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};
   grid.append(b);d.setUTCDate(d.getUTCDate()+1);
  }
  prev.disabled=first.getUTCFullYear()<=1;next.disabled=first.getUTCFullYear()>=9999;
 }
 prev.onclick=()=>{first.setUTCMonth(first.getUTCMonth()-1);draw()};
 next.onclick=()=>{first.setUTCMonth(first.getUTCMonth()+1);draw()};
 input.addEventListener('input',reset);reset();return box;
}
function caseConflicts(form,id,install,warning,visitId=''){
 const a=form.elements;
 let tasks=null,failed=false,conflict=false;
 const stamp=(date,time)=>Date.parse(date+'T'+time+'Z')/60000;
 function update(){
  const date=install?a.installDay.value:a.day.value,time=install?a.installTime.value:a.time.value;
  const length=Number(install?a.installMinutes.value:a.duration.value);
  conflict=false;warning.textContent='';
  if(!date||!time||(install?a.installState:a.state).value)return;
  if(!tasks){warning.textContent=failed?'Nie udało się sprawdzić kolizji. Zweryfikuj termin w kalendarzu.':'Sprawdzam dostępność terminu…';return}
  const start=stamp(date,time),from=start-(install?0:Number(a.buffer.value)),to=start+length;
  const hits=[];
  function check(t,kind,day,hour,duration,buffer,state,key=''){
   if(!day||!hour||state||(t.id===id&&install===kind&&(!install||key===visitId)))return;
   const at=stamp(day,hour);
   if(at-(buffer||0)<to&&from<at+duration)hits.push((kind?'Montaż':'Pomiar')+' · '+(t.name||'Bez imienia')+' · '+day+' '+hour);
  }
  for(const t of tasks){
   if(t.status==='Zamknięte')continue;
   check(t,false,t.day,t.time,t.duration||60,t.buffer,t.state);
   for(const v of taskFittings(t))check(t,true,v.date,v.time,v.minutes||240,0,v.state,v.id);
  }
  conflict=!!hits.length;
  if(conflict)warning.textContent='Terminy się pokrywają. '+hits.join(' / ');
 }
 form.addEventListener('input',update);form.addEventListener('change',update);
 api('/api/admin/studio').then(data=>{if(!Array.isArray(data.tasks))throw Error();tasks=data.tasks;update()}).catch(()=>{failed=true;update()});
 update();
 return ()=>{
  update();
  if(!warning.textContent)return true;
  if(!tasks&&!failed)return false;
  return confirm(warning.textContent+' Zapisać mimo to?');
 };
}

async function customerCard(task,day='',proposal='',eventKind=-1,installId='',onInboxChange){
 const dialog=el('dialog','','case-drawer'),head=el('div','','case-head'),close=button('Zamknij ×','secondary'),body=el('div','','case-body');
 dialog.setAttribute('aria-label','Karta klienta');dialog.dataset.lead=task.id;
 const toast=el('div','','case-notice');toast.hidden=true;
 head.append(el('span','Karta klienta'),close,toast);dialog.append(head,body);document.body.append(dialog);
 let toastTimer;
 function hideToast(){clearTimeout(toastTimer);toast.hidden=true}
 function showToast(message,until,undoAction){
  hideToast();toast.replaceChildren();
  if(!message||until<=Date.now())return;
  const text=el('span');text.setAttribute('role','status');
  toast.append(text);
  if(undoAction)toast.append(undoAction);
  toast.hidden=false;text.textContent=message;
  function expire(){
   if(toast.hidden)return;
   if(toast.contains(document.activeElement)||matchMedia('(hover: hover)').matches&&undoAction?.matches(':hover')){
    toastTimer=setTimeout(expire,750);return;
   }
   hideToast();
  }
  toastTimer=setTimeout(expire,Math.max(0,until-Date.now()));
 }
 let dirty=false,changed=false,saving=false,firstLoad=true;
 const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const openerEventKey=opener?.dataset?.eventKey||'';
 const openerInCalendar=!!opener?.closest?.('.desk-calendar');
 const openerInUpcoming=!!opener?.closest?.('.cal-next');
 let position=0,originIndex=-1,returnAction=null,focusAfterSave='';
 const attachmentUrls=new Map(),attachmentTasks=new Map();
 let photoModal=null,closePhotoModal=null;
 const attachmentAllowedMime=new Set(['image/jpeg','image/png','image/webp']);
 function attachmentEndpoint(leadId,fileId){
  return '/api/admin/inquiries-v2/'+encodeURIComponent(leadId)+'/'+encodeURIComponent(fileId);
 }
 function revokeAttachments(){
  if(closePhotoModal)closePhotoModal(false);
  if(photoModal){photoModal.remove();photoModal=null}
  for(const url of attachmentUrls.values())URL.revokeObjectURL(url);
  attachmentUrls.clear();attachmentTasks.clear();
 }
 function loadAttachmentUrl(leadId,fileId,force=false){
  const key=leadId+'/'+fileId;
  if(!force&&attachmentUrls.has(key))return Promise.resolve(attachmentUrls.get(key));
  if(!force&&attachmentTasks.has(key))return attachmentTasks.get(key);
  if(force&&attachmentUrls.has(key)){URL.revokeObjectURL(attachmentUrls.get(key));attachmentUrls.delete(key)}
  const task=(async()=>{
   let response;
   try{response=await fetch(attachmentEndpoint(leadId,fileId),{credentials:'same-origin',cache:'no-store'})}
   catch{throw Error('Brak połączenia. Nie udało się wczytać zdjęcia.')}
   if(response.status===401){leavePanel();throw Object.assign(Error('Sesja wygasła.'),{session:true})}
   if(!response.ok)throw Error(response.status===404?'Nie znaleziono zdjęcia.':'Nie udało się wczytać zdjęcia.');
   const mime=(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
   if(!attachmentAllowedMime.has(mime))throw Error('Nieobsługiwany format zdjęcia.');
   const blob=await response.blob();
   if(!blob.size)throw Error('Nie udało się wczytać zdjęcia.');
   const url=URL.createObjectURL(blob);
   if(!dialog.open){URL.revokeObjectURL(url);throw Error('Zamknięto kartę.')}
   attachmentUrls.set(key,url);
   return url;
  })().finally(()=>{if(attachmentTasks.get(key)===task)attachmentTasks.delete(key)});
  attachmentTasks.set(key,task);
  return task;
 }
 function createClientAttachments(item){
  const section=el('section','','case-attachments-section');
  section.setAttribute('aria-label','Zdjęcia od klienta');
  section.append(el('h3','Zdjęcia od klienta'));
  const grid=el('div','','case-attachments');
  section.append(grid);
  const cards=[];
  const makeDownload=(fileId,index,cls='secondary case-attachment-download')=>{
   const a=el('a','Pobierz',cls);
   a.href=attachmentEndpoint(item.id,fileId);
   a.setAttribute('download','');
   const sr=el('span',' zdjęcie '+(index+1),'visually-hidden');
   a.append(sr);
   return a;
  };
  let activeIndex=0,activeOpener=null,activeToken=0,modalRefs=null;
  function ensureModal(){
   if(photoModal&&modalRefs)return modalRefs;
   const modal=el('dialog','','case-photo-modal');
   modal.setAttribute('aria-label','Podgląd zdjęcia od klienta');
   const frame=el('div','','case-photo-frame');
   const headBar=el('div','','case-photo-head');
   const counter=el('p','','case-photo-counter');counter.setAttribute('role','status');counter.setAttribute('aria-live','polite');
   const headActions=el('div','','case-photo-actions');
   const modalDownload=el('a','Pobierz','secondary case-photo-download');modalDownload.setAttribute('download','');
   const modalDownloadSr=el('span','','visually-hidden');modalDownload.append(modalDownloadSr);
   const modalClose=button('Zamknij ×','secondary case-photo-close');modalClose.setAttribute('aria-label','Zamknij podgląd');
   headActions.append(modalDownload,modalClose);
   headBar.append(counter,headActions);
   const stage=el('div','','case-photo-stage');
   const statusText=el('p','','case-photo-status');statusText.setAttribute('role','status');
   const errorBox=el('div','','case-photo-error');errorBox.setAttribute('role','alert');errorBox.hidden=true;
   const errorMsg=el('p');const errorRetry=button('Spróbuj ponownie','secondary');
   errorBox.append(errorMsg,errorRetry);
   const fullImg=el('img','','case-photo-img');fullImg.hidden=true;fullImg.decoding='async';
   stage.append(statusText,errorBox,fullImg);
   const navBar=el('div','','case-photo-nav');
   const prevBtn=button('← Poprzednie','secondary');prevBtn.setAttribute('aria-label','Poprzednie zdjęcie');
   const strip=el('div','','case-photo-strip');strip.setAttribute('role','group');strip.setAttribute('aria-label','Wybór zdjęcia');
   const nextBtn=button('Następne →','secondary');nextBtn.setAttribute('aria-label','Następne zdjęcie');
   navBar.append(prevBtn,strip,nextBtn);
   frame.append(headBar,stage,navBar);
   modal.append(frame);
   document.body.append(modal);
   photoModal=modal;
   const close=(restoreFocus=true)=>{
    if(!modal.open)return;
    activeToken++;
    modal.close();
    if(restoreFocus&&activeOpener?.isConnected)activeOpener.focus({preventScroll:true});
   };
   closePhotoModal=close;
   modalClose.onclick=()=>close(true);
   modal.oncancel=e=>{e.preventDefault();close(true)};
   const outsideModal=e=>{
    const r=frame.getBoundingClientRect();
    return e.target===modal&&(e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom);
   };
   let modalBackdrop=false;
   modal.onpointerdown=e=>{modalBackdrop=e.isPrimary&&e.button===0&&outsideModal(e)};
   modal.onpointercancel=()=>{modalBackdrop=false};
   modal.onclick=e=>{const dismiss=modalBackdrop&&outsideModal(e);modalBackdrop=false;if(dismiss)close(true)};
   modal.onkeydown=e=>{
    if(!modal.open||item.files.length<2)return;
    if(e.key==='ArrowLeft'&&activeIndex>0){e.preventDefault();showPhoto(activeIndex-1)}
    else if(e.key==='ArrowRight'&&activeIndex<item.files.length-1){e.preventDefault();showPhoto(activeIndex+1)}
   };
   let touchStart=null;
   stage.addEventListener('touchstart',e=>{
    if(e.touches.length===1)touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY};
   },{passive:true});
   stage.addEventListener('touchend',e=>{
    if(!touchStart||e.changedTouches.length!==1){touchStart=null;return}
    const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;
    touchStart=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.2){
     if(dx<0&&activeIndex<item.files.length-1)showPhoto(activeIndex+1);
     else if(dx>0&&activeIndex>0)showPhoto(activeIndex-1);
    }else if(dy>80&&dy>Math.abs(dx)*1.4){
     close(true);
    }
   },{passive:true});
   prevBtn.onclick=()=>{if(activeIndex>0)showPhoto(activeIndex-1)};
   nextBtn.onclick=()=>{if(activeIndex<item.files.length-1)showPhoto(activeIndex+1)};
   errorRetry.onclick=()=>showPhoto(activeIndex,true);
   modalRefs={modal,counter,modalDownload,modalDownloadSr,modalClose,statusText,errorBox,errorMsg,fullImg,navBar,prevBtn,nextBtn,strip};
   return modalRefs;
  }
  function syncStrip(){
   if(!modalRefs)return;
   const {navBar,prevBtn,nextBtn,strip,modalClose}=modalRefs;
   navBar.hidden=item.files.length<2;
   const prevFocused=document.activeElement===prevBtn,nextFocused=document.activeElement===nextBtn;
   prevBtn.disabled=activeIndex<=0;
   nextBtn.disabled=activeIndex>=item.files.length-1;
   if(prevFocused&&prevBtn.disabled)(nextBtn.disabled?modalClose:nextBtn).focus({preventScroll:true});
   else if(nextFocused&&nextBtn.disabled)(prevBtn.disabled?modalClose:prevBtn).focus({preventScroll:true});
   strip.replaceChildren();
   if(item.files.length<2)return;
   item.files.forEach((fileId,idx)=>{
    const b=button('','case-photo-dot');
    b.setAttribute('aria-label','Zdjęcie '+(idx+1)+' z '+item.files.length);
    b.setAttribute('aria-pressed',String(idx===activeIndex));
    const url=attachmentUrls.get(item.id+'/'+fileId);
    if(url){const im=el('img');im.src=url;im.alt='';b.append(im)}
    else b.textContent=String(idx+1);
    b.onclick=()=>showPhoto(idx);
    strip.append(b);
   });
  }
  async function loadThumb(entry,force=false){
   const {fileId,index,thumb,img,state,retry}=entry;
   thumb.setAttribute('aria-busy','true');
   state.hidden=false;state.textContent='Wczytuję…';state.className='case-attachment-state';
   retry.hidden=true;img.hidden=true;
   try{
    const url=await loadAttachmentUrl(item.id,fileId,force);
    if(!thumb.isConnected)return;
    img.onload=()=>{
     img.hidden=false;state.hidden=true;thumb.removeAttribute('aria-busy');
     if(photoModal?.open)syncStrip();
    };
    img.onerror=()=>{
     const key=item.id+'/'+fileId;
     if(attachmentUrls.get(key)===url){URL.revokeObjectURL(url);attachmentUrls.delete(key)}
     img.hidden=true;state.hidden=false;state.textContent='Nie udało się wyświetlić miniatury.';state.className='case-attachment-state is-error';
     retry.hidden=false;thumb.removeAttribute('aria-busy');
    };
    img.src=url;
   }catch(e){
    if(e.session||!thumb.isConnected)return;
    img.hidden=true;state.hidden=false;state.textContent=e.message||'Nie udało się wczytać zdjęcia.';state.className='case-attachment-state is-error';
    retry.hidden=false;thumb.removeAttribute('aria-busy');
   }
  }
  async function showPhoto(index,force=false){
   const refs=ensureModal();
   activeIndex=index;
   const fileId=item.files[index],total=item.files.length,token=++activeToken;
   refs.counter.textContent='Zdjęcie '+(index+1)+' z '+total;
   refs.modalDownload.href=attachmentEndpoint(item.id,fileId);
   refs.modalDownloadSr.textContent=' zdjęcie '+(index+1);
   refs.fullImg.hidden=true;refs.errorBox.hidden=true;
   refs.statusText.hidden=false;refs.statusText.textContent='Wczytuję zdjęcie…';
   syncStrip();
   try{
    const url=await loadAttachmentUrl(item.id,fileId,force);
    if(token!==activeToken||!refs.modal.open)return;
    refs.fullImg.alt='Zdjęcie od klienta '+(index+1)+' z '+total;
    refs.fullImg.onload=()=>{
     if(token!==activeToken)return;
     refs.statusText.hidden=true;refs.errorBox.hidden=true;refs.fullImg.hidden=false;
     const card=cards[index];
     if(card&&card.img.hidden){card.img.src=url;card.img.hidden=false;card.state.hidden=true;card.retry.hidden=true;card.thumb.removeAttribute('aria-busy')}
     syncStrip();
    };
    refs.fullImg.onerror=()=>{
     if(token!==activeToken)return;
     const key=item.id+'/'+fileId;
     if(attachmentUrls.get(key)===url){URL.revokeObjectURL(url);attachmentUrls.delete(key)}
     refs.fullImg.hidden=true;refs.statusText.hidden=true;
     refs.errorMsg.textContent='Nie udało się wyświetlić zdjęcia. Możesz spróbować ponownie lub pobrać plik.';
     refs.errorBox.hidden=false;
    };
    refs.fullImg.src=url;
   }catch(e){
    if(e.session||token!==activeToken||!refs.modal.open)return;
    refs.fullImg.hidden=true;refs.statusText.hidden=true;
    refs.errorMsg.textContent=(e.message||'Nie udało się wczytać zdjęcia.')+' Możesz spróbować ponownie lub pobrać plik.';
    refs.errorBox.hidden=false;
   }
  }
  function openModal(index,opener){
   const refs=ensureModal();
   activeOpener=opener;
   if(!refs.modal.open)refs.modal.showModal();
   refs.modalClose.focus({preventScroll:true});
   void showPhoto(index,false);
  }
  item.files.forEach((fileId,i)=>{
   const card=el('figure','','case-attachment');
   const thumb=button('','case-attachment-thumb');
   thumb.setAttribute('aria-label','Powiększ zdjęcie od klienta '+(i+1)+' z '+item.files.length);
   const img=el('img');img.alt='Zdjęcie od klienta '+(i+1);img.decoding='async';img.hidden=true;
   const state=el('span','Wczytuję…','case-attachment-state');
   thumb.append(img,state);
   const retry=button('Ponów','secondary case-attachment-retry');retry.hidden=true;
   const bar=el('figcaption','','case-attachment-bar');
   const captionText=el('span','Zdjęcie '+(i+1),'case-attachment-label');
   const download=makeDownload(fileId,i);
   bar.append(captionText,retry,download);
   card.append(thumb,bar);
   grid.append(card);
   const entry={fileId,index:i,thumb,img,state,retry};
   cards.push(entry);
   thumb.onclick=()=>openModal(i,thumb);
   retry.onclick=()=>loadThumb(entry,true);
  });
  return {node:section,loadAll:()=>cards.forEach(entry=>void loadThumb(entry,false))};
 }
 const navKey=crypto.randomUUID();
 let pageEntered=false;
 function enterPage(){
  if(!pageEntered&&window.history.state?.caseView!==navKey){window.history.pushState({caseView:navKey},'');pageEntered=true}
 }
 function exitPage(){
  returnAction=null;
  if(pageEntered&&window.history.state?.caseView===navKey){pageEntered=false;window.history.back()}
 }
 function browserBack(){
  if(window.history.state?.caseView!==navKey)pageEntered=false;
  if(photoModal?.open){closePhotoModal(true);enterPage();return}
  if(!dialog.open||!returnAction||window.history.state?.caseView===navKey)return;
  returnAction();
  if(returnAction)enterPage();
 }
 function protect(e){if(dirty||saving){e.preventDefault();e.returnValue=''}}
 window.addEventListener('beforeunload',protect);
 window.addEventListener('popstate',browserBack);

 function leave(){
  if(!saving&&(!dirty||confirm('Zamknąć kartę bez zapisania zmian?')))dialog.close();
 }
 close.onclick=leave;
 const outside=e=>{
  const r=dialog.getBoundingClientRect();
  return e.target===dialog&&(e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom);
 };
 let backdrop=false;
 dialog.onpointerdown=e=>{backdrop=e.isPrimary&&e.button===0&&outside(e)};
 dialog.onpointercancel=()=>{backdrop=false};
 dialog.onclick=e=>{
  const dismiss=backdrop&&outside(e);
  backdrop=false;
  if(dismiss)leave();
 };
 dialog.oncancel=e=>{e.preventDefault();if(returnAction)returnAction();else leave()};
 async function syncDeskBehind(){
  if(q('#pulpit').hidden)return;
  const search=q('.command-tools input'),stage=q('.command-tools select');
  const date=q('.desk-calendar input'),range=q('.desk-calendar select');
  const searchVal=search?.value||'',stageVal=stage?.value||'';
  const dateVal=date?.value||'',rangeVal=range?.value||'';
  await overview();
  if(q('#pulpit').hidden||!q('.command-tools input'))return;
  if(search&&stage){
   q('.command-tools input').value=searchVal;
   q('.command-tools select').value=stageVal;
   q('.command-tools input').dispatchEvent(new Event('input'));
  }
  if(date&&range){
   q('.desk-calendar input').value=dateVal;
   q('.desk-calendar select').value=rangeVal;
   q('.desk-calendar input').dispatchEvent(new Event('change'));
  }
 }
 let deskSynced=false,deskSyncTask=null;
 function scheduleDeskSync(){
  deskSynced=true;
  deskSyncTask=syncDeskBehind().catch(()=>{}).finally(()=>{deskSyncTask=null});
  return deskSyncTask;
 }
 function restoreOpenerFocus(){
  if(opener&&opener.isConnected){opener.focus({preventScroll:true});return}
  if(q('#pulpit').hidden)return;
  if(openerEventKey){
   const selector='[data-event-key="'+CSS.escape(openerEventKey)+'"]';
   const scope=openerInUpcoming?q('.cal-next'):openerInCalendar?q('.cal-agenda'):q('#overview');
   const exact=scope?.querySelector(selector)||q('#overview')?.querySelector(selector);
   if(exact){exact.focus({preventScroll:true});return}
  }
  if(openerInCalendar){
   const fallback=q('.cal-agenda .cal-event')||q('.desk-calendar input[type=date]')||q('.cal-top button');
   if(fallback){fallback.focus({preventScroll:true});return}
  }
  const deskFallback=q('#overview .desk-row')||q('#overview .command-card');
  if(deskFallback)deskFallback.focus({preventScroll:true});
 }
 dialog.onclose=async()=>{
  revokeAttachments();
  hideToast();
  window.removeEventListener('beforeunload',protect);
  window.removeEventListener('popstate',browserBack);
  exitPage();
  dialog.remove();
  if(onInboxChange){
   if(changed)await onInboxChange();
   if(opener&&opener.isConnected)opener.focus({preventScroll:true});
   return;
  }
  if(deskSyncTask)await deskSyncTask;
  else if(changed&&!deskSynced&&!q('#pulpit').hidden)await syncDeskBehind();
  restoreOpenerFocus();
 };
 dialog.showModal();
 async function load(undo,notice=''){
  hideToast();
  body.replaceChildren(el('p','Wczytuję sprawę…'));
  try{
   let item=safeArray(await api('/api/admin/inquiries-v2?lead='+encodeURIComponent(task.id))).find(t=>t.id===task.id);
   if(!dialog.open)return;
   if(firstLoad&&item&&!proposal&&!(eventKind===1&&day&&!installId)&&canMarkOpened(item)){
    const before=item;
    try{
     item=await openInquiry(item);
     if(item&&(before.status||'Nowe')!==item.status)changed=true;
    }catch(e){
     if(e.session)throw e;
     notice='Nie udało się automatycznie zmienić statusu.';
    }
    if(!dialog.open)return;
   }
   firstLoad=false;
   if(!item||item.archived){changed=true;body.textContent='Sprawa jest już niedostępna lub trafiła do archiwum.';return}
   if(proposal&&(item.status||'Nowe')!==task.status){proposal='';notice='Status został zmieniony. Sprawdź aktualne dane.'}
   draw(item,undo,notice,Date.now()+10000);
  }catch(e){
   const retry=button('Wczytaj ponownie','secondary');retry.onclick=()=>load(undo,notice);
   body.replaceChildren(el('p',notice+' Nie udało się odczytać sprawy.'),retry);
  }
 }
 function draw(item,undo,notice,noticeUntil){
  if(photoModal){if(closePhotoModal)closePhotoModal(false);photoModal.remove();photoModal=null;closePhotoModal=null}
  const statuses=workStatuses(),status=item.status||statuses[0],n=statuses.indexOf(status),m=item.meeting;
  const shortcuts=el('div','','actions');
  const f=leadForm(item,shortcuts,result=>{
   saving=false;changed=true;deskSynced=false;dirty=false;day='';proposal='';eventKind=-1;exitPage();
   installId='';resetToTop();
   if(f.querySelector('[data-archive]').checked){dialog.close();return}
   if(onInboxChange)void onInboxChange({background:true});
   else if(!q('#pulpit').hidden)void scheduleDeskSync();
   load({...caseSnapshot(item),revision:result.revision},'Zapisano zmiany.');
  });
  const a=f.elements,save=f.querySelector('[data-save-work]'),msg=save.nextElementSibling;
  f.addEventListener('submit',()=>{saving=true;queueMicrotask(()=>{if(!save.disabled)saving=false})});
  const watch=new MutationObserver(()=>{saving=save.disabled;f.inert=saving});watch.observe(save,{attributes:true,attributeFilter:['disabled']});
  f.oninput=f.onchange=()=>{if(f.isConnected)dirty=true};
  const installations=caseFittings(m).slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const pendingFits=installations.filter(v=>!v.state);
  const home=el('section','','case-home'),page=el('section','','case-page'),stash=el('div'),footer=el('div','','case-footer');
  const current=a.status,preview=f.querySelector('.case-preview'),archive=f.querySelector('[data-archive]');
  const fields={};
  for(const field of Array.from(a))if(field.name)fields[field.name]=field;
  const meeting=fields.day.closest('details'),installation=fields.installDay.closest('details');
  const reply=f.querySelector('[aria-label="Treść odpowiedzi"]')?.closest('details');
  const attach=f.querySelector(':scope > button[type=button]');
  const review=fields.review?.closest('label'),thanks=review?.previousElementSibling;

  const details=[...f.querySelectorAll('details')].find(t=>t.querySelector('summary')?.textContent==='Dane z formularza i pytania pomocnicze');
  const headName=el('h2'),nameButton=button(item.name||'Bez imienia','case-client-name'),sub=el('p',[cats[item.category]||item.category,item.town].filter(Boolean).join(' · '));
  nameButton.title='Otwórz dane klienta';nameButton.onclick=openClient;headName.append(nameButton);
  const top=el('div','','case-topline'),more=button('···','secondary case-more-trigger'),anchor=el('div','','case-menu-anchor');
  more.setAttribute('aria-label','Więcej działań');more.setAttribute('aria-expanded','false');
  const actions=el('div','','case-overflow');actions.hidden=true;actions.id='case-options-'+navKey;
  more.setAttribute('aria-controls',actions.id);
  anchor.append(more,actions);
  const back=button('← Wstecz','secondary');back.hidden=true;
  const caption=el('span','Karta klienta'),remind=button('','secondary case-reminder');
  const reminderNote=(m.reminderNote||'').trim();
  const reminderStamp=[item.reminder,m.reminderTime].filter(Boolean).join(' · ');
  const reminderShort=shortReminderStamp(item.reminder,m.reminderTime);
  const reminderAccessible=reminderStamp?'Przypomnienie: '+[reminderStamp,reminderNote].filter(Boolean).join(' · '):'Przypomnienie';
  remind.setAttribute('aria-label',reminderAccessible);
  remind.title=reminderStamp?reminderAccessible:'Ustaw przypomnienie';
  if(reminderStamp)remind.dataset.hasReminder='true';
  remind.append(bellIcon(!!reminderStamp));
  if(reminderShort)remind.append(el('span',reminderShort,'case-reminder-badge'));
  remind.onclick=()=>{
   if(saving||!f.isConnected)return;
   if(page.hidden)openReminder();else if(!remind.hasAttribute('aria-current'))returnHome('reminder');
  };
  head.replaceChildren(back,caption,remind,close,toast);
  top.append(headName,anchor);
  current.className='case-badge';
  current.setAttribute('aria-label','Status sprawy');
  const statusArea=el('div','','case-status');
  const statusError=el('p','','case-status-error');statusError.setAttribute('role','alert');
  statusArea.append(current,statusError);
  const steps=el('ol','','case-steps');
  steps.setAttribute('role','list');
  steps.setAttribute('aria-label','Postęp współpracy');
  const phase=[0,0,0,1,2,2,3,4,4][n];
  for(const [i,label] of ['Kontakt','Pomiar','Wycena','Montaż','Koniec'].entries()){
   const step=el('li',label);
   if(phase===i)step.setAttribute('aria-current','step');
   else if(n!==8&&i<phase)step.classList.add('case-step-past');
   steps.append(step);
  }
  const excerpt=el('section','','case-summary');
  let clientPhotos=null;
  if(item.message)excerpt.append(el('p',item.message,'message'));
  if(item.message||item.files.length||item.inspirations.length){
   const materials=button('Zapytanie i materiały','secondary case-materials');
   materials.onclick=()=>{show('Zapytanie i materiały',[info],null);clientPhotos?.loadAll()};
   excerpt.append(materials);
  }
  home.append(steps,top,sub,excerpt,statusArea);
  stash.hidden=true;page.hidden=true;footer.hidden=true;
  stash.append(...f.children);
  footer.append(preview,msg,save);
  f.append(home,page,footer,stash);
  body.replaceChildren(f);
  f.classList.add('context-form');
  let guard=()=>true;
  function discard(){
   if(saving||dirty&&!confirm('Wrócić bez zapisania zmian?'))return false;
   dirty=false;return true;
  }
  function resetToTop(target='name'){
   position=0;originIndex=-1;focusAfterSave=target;dialog.scrollTop=0;
  }
  function returnHome(nextView=''){
   if(!discard())return;
   if(nextView!=='reminder')exitPage();
   day='';eventKind=nextView==='reminder'?2:-1;proposal='';installId='';
   draw(item,undo,notice,noticeUntil);
  }
  back.onclick=()=>returnHome();
  returnAction=null;
  function action(parent,text,fn,cls='secondary'){
   const b=button(text,cls);b.onclick=fn;parent.append(b);return b;
  }
  function row(label,value,fn){
   const b=action(home,'',fn,'case-option');
   b.append(el('strong',label),el('span',value),el('b','›'));
  }
  function field(name){return fields[name].closest('label')||fields[name]}
  function labelled(label,node){const box=el('label',label);box.append(node);return box}
  function show(label,parts,saveText,focus){
   position=dialog.scrollTop;
   originIndex=[...home.querySelectorAll('button,a,select')].indexOf(document.activeElement);
   home.hidden=true;page.hidden=false;footer.hidden=!saveText;back.hidden=false;hideToast();
   caption.textContent=item.name||'Sprawa';toggleActions(false);
   const h=el('h2',label);h.tabIndex=-1;
   page.replaceChildren(h,...parts.filter(Boolean));
   save.textContent=saveText||'Zapisz';
   if(label==='Przypomnienie')remind.setAttribute('aria-current','page');
   returnAction=returnHome;
   enterPage();
   dialog.scrollTop=0;(focus||h).focus({preventScroll:true});
  }
  function propose(s){
   current.value=s;current.dispatchEvent(new Event('change',{bubbles:true}));
  }
  current.onchange=async()=>{
   if(!page.hidden||saving||current.value===status)return;
   const previous=caseSnapshot(item),selected=current.value;
   saving=true;f.inert=true;statusError.textContent='';dialog.scrollTop=0;
   try{
    const result=await send('/api/admin/inquiries-v2','PUT',{...previous,status:selected,revision:item.revision||0});
    changed=true;deskSynced=false;dirty=false;proposal='';day='';eventKind=-1;resetToTop('status');
    if(onInboxChange)void onInboxChange({background:true});
    else if(!q('#pulpit').hidden)void scheduleDeskSync();
    await load({...previous,revision:result.revision},'Zapisano zmiany.');
   }catch(error){
    current.value=status;proposal='';dirty=false;statusError.textContent=error.message;
    const refresh=button('Odśwież kartę','secondary');refresh.onclick=()=>{resetToTop('status');load()};statusError.append(' ',refresh);
   }finally{saving=false;f.inert=false;if(f.isConnected){current.focus({preventScroll:true});dialog.scrollTop=0}}
  };
  f.addEventListener('submit',e=>{
   if(footer.hidden||!guard()){e.preventDefault();e.stopImmediatePropagation()}
  },true);
  function openNote(){
   show('Prywatna notatka',[field('notes'),attach],'Zapisz notatkę',fields.notes);
   if(attach)attach.addEventListener('click',()=>{dirty=true});
  }
  function openCall(){
   const last=item.meta.calls?.at(-1);
   show('Rozmowa',[last&&el('h3','Ostatnia notatka z rozmowy'),last&&el('p',last.text,'message'),field('contact')],'Zapisz rozmowę',fields.contact);
  }
  function openReminder(){
   const clear=button('Usuń przypomnienie','danger');
   clear.onclick=()=>deleteReminder();
   show('Przypomnienie',[reminderEditor(fields.reminder,fields.reminderTime),field('reminderNote'),item.reminder&&clear],'Zapisz przypomnienie');
  }
  async function quickSave(payload,undoSource,successText,focusTarget='name'){
   if(saving)return;
   saving=true;f.inert=true;statusError.textContent='';dialog.scrollTop=0;
   try{
    const result=await send('/api/admin/inquiries-v2','PUT',{...payload,revision:item.revision||0});
    changed=true;deskSynced=false;dirty=false;proposal='';day='';eventKind=-1;installId='';exitPage();resetToTop(focusTarget);
    if(onInboxChange)void onInboxChange({background:true});
    else if(!q('#pulpit').hidden)void scheduleDeskSync();
    await load({...undoSource,revision:result.revision},successText);
   }catch(error){
    if(error.session)return;
    statusError.textContent=error.message||'Nie udało się zapisać zmiany.';
    const refresh=button('Odśwież kartę','secondary');refresh.onclick=()=>{resetToTop('status');load()};
    statusError.append(' ',refresh);
   }finally{saving=false;f.inert=false}
  }
  function cancelMeasurement(){
   if(!m.date||m.state||saving)return;
   if(!confirm('Odwołać pomiar '+stamp(m)+'? Termin zniknie z aktywnego kalendarza, ślad pozostanie w historii, a status i pozostałe terminy sprawy nie ulegną zmianie.'))return;
   const prev=caseSnapshot(item);
   void quickSave({...prev,meeting:{...prev.meeting,state:'Odwołany'}},prev,'Odwołano pomiar.');
  }
  function cancelInstallation(v){
   if(!v||v.state||saving)return;
   const desc=[v.date,v.time,v.note].filter(Boolean).join(' · ');
   if(!confirm('Odwołać montaż '+desc+'? Termin zniknie z aktywnego kalendarza, ślad pozostanie w historii, a pozostałe terminy i status sprawy nie ulegną zmianie.'))return;
   const prev=caseSnapshot(item);
   const nextInstalls=prev.meeting.installs.map(x=>x.id===v.id?{...x,state:'Odwołany'}:x);
   void quickSave({...prev,meeting:{...prev.meeting,installs:nextInstalls,installChange:v.id}},prev,'Odwołano montaż.');
  }
  function deleteReminder(){
   if(!item.reminder||saving)return;
   if(!confirm('Usunąć przypomnienie '+reminderStamp+'? Pozostałe terminy, notatki i status sprawy pozostaną bez zmian.'))return;
   const prev=caseSnapshot(item);
   void quickSave({...prev,reminder:'',meeting:{...prev.meeting,reminderTime:'',reminderNote:''}},prev,'Usunięto przypomnienie.');
  }
  function editFitting(visitId){
   const before=installations.find(v=>v.id===visitId),id=before?.id||crypto.randomUUID();
   fields.installDay.value=before?.date||'';
   fields.installTime.value=before?.time||'';
   fields.installMinutes.value=String(before?.minutes||240);
   fields.installAddress.value=before?.address||'';
   fields.installNote.value=before?.note||'';
   fields.installState.value=before?.state||'';
   f.fittingChange=()=>{
    const visit={id,date:fields.installDay.value,time:fields.installTime.value,minutes:Number(fields.installMinutes.value),address:fields.installAddress.value,note:fields.installNote.value,state:fields.installState.value};
    const all=caseFittings(m).map(x=>x.id===id?visit:x);
    if(!before)all.push(visit);
    return {visit,before,all};
   };
   return id;
  }
  function openInstalls(){
   if(!installations.length){openVisit(true);return}
   const list=el('div','','case-install-list');
   action(list,'+ Dodaj montaż',()=>openVisit(true)).disabled=installations.length>=60;
   for(const v of installations){
    const card=el('div','','case-install-card');
    const rowBtn=action(card,'',()=>openVisit(true,false,v.id),'case-option');
    rowBtn.append(el('strong',stamp(v)),el('span',[v.note,v.address].filter(Boolean).join(' · ')||'Edytuj termin'),el('b','›'));
    if(!v.state){
     const strip=el('div','','case-visit-strip');
     if(n===6){
      const doneBtn=action(strip,'Zakończ',()=>finishVisit(v),'case-visit-btn');
      doneBtn.setAttribute('aria-label','Zakończ montaż '+v.date+' '+v.time);
     }
     const moveBtn=action(strip,'Przesuń',()=>openVisit(true,false,v.id),'secondary case-visit-btn');
     moveBtn.setAttribute('aria-label','Przesuń montaż '+v.date+' '+v.time);
     const cancelBtn=action(strip,'Odwołaj',()=>cancelInstallation(v),'danger case-visit-btn');
     cancelBtn.setAttribute('aria-label','Odwołaj montaż '+v.date+' '+v.time);
     card.append(strip);
    }
    list.append(card);
   }
   show('Terminy montażu',[list],null);
  }
  function openVisit(install=false,rebook=false,visitId=''){
   if(install&&!visitId&&installations.length>=60)return;
   const visitKey=install?editFitting(visitId):'';
   const date=install?fields.installDay:fields.day,time=install?fields.installTime:fields.time;
   const group=install?installation:meeting;
   const warning=el('p','','case-warning');warning.setAttribute('role','alert');
   const state=install?fields.installState:fields.state;
   if(rebook){date.value='';time.value='';state.value=''}
   if(install||rebook){date.required=time.required=true;}
   if(install&&day&&!visitId)date.value=day;
   const addressHint=install&&!fields.installAddress.value&&m.address;
   fields.installAddress.placeholder=addressHint?'Adres pomiaru: '+m.address:'';
   const useAddress=button('Użyj adresu pomiaru','secondary');
   useAddress.onclick=()=>{fields.installAddress.value=m.address;dirty=true};
   const pair=el('div','','case-pair');pair.append(field(date.name),field(time.name));
   const other=[...group.children].filter(t=>t.tagName!=='SUMMARY');
   const statusField=labelled(install?'Stan montażu':'Stan pomiaru',state);
   const label=install?(visitId?'Montaż':'Dodaj montaż'):rebook?'Umów pomiar ponownie':'Pomiar';
   show(label,[rebook&&el('p','Poprzedni termin: '+stamp(m)),caseDatePicker(date),pair,warning,statusField,...other.filter(t=>t!==state),addressHint&&useAddress],install?'Zapisz montaż':'Zapisz pomiar',day?time:rebook?date:null);
   guard=caseConflicts(f,item.id,install,warning,visitKey);
   if(!install&&day&&(!date.value||date.value===day||confirm('Zmienić termin z '+date.value+' na '+day+'?'))){
    date.value=day;state.value='';date.dispatchEvent(new Event('input',{bubbles:true}));dirty=false;
   }
   if(install)date.dispatchEvent(new Event('input',{bubbles:true}));
   dirty=false;
  }
  function openMessage(){
   const text=reply.querySelector('textarea'),select=reply.querySelector('select');
   text.rows=8;
   const subjectInput=el('input');subjectInput.type='text';subjectInput.name='mailSubject';subjectInput.maxLength=180;subjectInput.required=true;
   const defaultSubject=()=>select.value==='Potwierdzenie pomiaru'?'Potwierdzenie terminu pomiaru · VikiMeble':select.value==='Po montażu i opinia'||select.value==='Opinia'?'Dziękujemy za współpracę · VikiMeble':'Odpowiedź na zapytanie · VikiMeble';
   subjectInput.value=defaultSubject();
   let requestId=crypto.randomUUID(),sendingMail=false,mailState=null,uncertainLock=false,lockedSignature='',sentUnrecorded=false,blockedReason='',firstAttemptAt=0,expiresAt=0,matchingHistory=false,matchSeq=0;
   let serverReplies=Array.isArray(item.meta?.replies)?item.meta.replies.slice():[];
   const keyWindowMs=()=>Number(mailState?.keyWindowMs)||23*3600000;
   const actualRecipient=()=>mailState?.testMode?mailState.forcedRecipient:item.email;
   const signature=()=>JSON.stringify([item.id,actualRecipient(),mailState?.replyTo||'',subjectInput.value.trim(),text.value.trim()]);
   const replyFingerprint=async parts=>{
    if(!globalThis.crypto?.subtle)return '';
    const bytes=new TextEncoder().encode(JSON.stringify(parts));
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
   };
   const metaBox=el('div','','case-mail-meta'),stateBanner=el('p','Sprawdzam konfigurację wysyłki…','case-mail-banner');
   stateBanner.setAttribute('role','status');
   metaBox.append(el('p','Odbiorca z karty: '+item.email,'case-mail-recipient'),stateBanner);
   const retryBox=el('label','','check case-mail-retry-check');retryBox.hidden=true;
   const retryConfirm=el('input');retryConfirm.type='checkbox';
   retryBox.append(retryConfirm,el('span','Sprawdziłem historię sprawy i panel dostawcy — chcę ponowić tę samą wiadomość z tym samym kluczem wysyłki.'));
   const sendBtn=button('Wyślij','case-mail-send');sendBtn.disabled=true;
   const copy=button('Kopiuj treść','secondary'),feedback=el('p','','case-mail-feedback');feedback.setAttribute('role','status');
   const actionRow=el('div','','case-mail-actions');actionRow.append(sendBtn,copy);
   const note=el('p','Prywatne załączniki klienta nie są dołączane. Wskaźnik konfiguracji i przyjęcie wiadomości przez dostawcę nie potwierdzają doręczenia do skrzynki odbiorcy.','hint');
   copy.onclick=async()=>{try{await navigator.clipboard.writeText(text.value);feedback.textContent='Skopiowano treść.'}catch{text.select();feedback.textContent='Skopiuj zaznaczoną treść.'}};
   const syncSendState=()=>{
    if(sentUnrecorded){sendBtn.disabled=true;sendBtn.textContent='Wysłano · sprawdź historię';return}
    if(uncertainLock&&expiresAt&&Date.now()>=expiresAt){
     uncertainLock=false;retryBox.hidden=true;retryConfirm.checked=false;
     blockedReason='Upłynął bezpieczny okres utrzymywania klucza wysyłki przez dostawcę dla poprzedniej niepewnej próby tej wiadomości. Wysyłka identycznej treści jest zablokowana, aby uniknąć duplikatu — sprawdź panel dostawcy lub zmień treść.';
     feedback.className='case-mail-feedback is-uncertain';feedback.setAttribute('role','alert');feedback.textContent=blockedReason;
    }
    if(blockedReason){sendBtn.disabled=true;sendBtn.textContent='Zablokowano · sprawdź dostawcę';return}
    if(sendingMail||matchingHistory||!mailState?.ready){sendBtn.disabled=true;return}
    if(uncertainLock){
     sendBtn.disabled=!retryConfirm.checked;
     sendBtn.textContent='Ponów z tym samym kluczem';
    }else{
     sendBtn.disabled=false;
     sendBtn.textContent='Wyślij';
    }
   };
   retryConfirm.onchange=syncSendState;
   const syncHistoryMatch=async(preserveLocalFeedback=false)=>{
    if(!mailState?.ready){matchingHistory=false;syncSendState();return}
    const seq=++matchSeq;
    const subject=subjectInput.value.trim(),message=text.value.trim(),currentSig=signature();
    if(subject.length<3||message.length<3){
     if(!uncertainLock||currentSig!==lockedSignature){
      blockedReason='';uncertainLock=false;lockedSignature='';firstAttemptAt=0;expiresAt=0;retryConfirm.checked=false;retryBox.hidden=true;
      requestId=crypto.randomUUID();
     }
     matchingHistory=false;syncSendState();return;
    }
    matchingHistory=true;syncSendState();
    const fp=await replyFingerprint([item.id,actualRecipient(),mailState.replyTo||'',subject,message]);
    if(seq!==matchSeq||!sendBtn.isConnected)return;
    matchingHistory=false;
    const sameFp=fp?serverReplies.filter(r=>r.fingerprint===fp):[];
    const now=Date.now(),win=keyWindowMs();
    const sentMatch=[...sameFp].reverse().find(r=>r.state==='sent'&&now-Number(r.firstAt||r.at||0)<win);
    const activeMatch=[...sameFp].reverse().find(r=>r.state==='pending'||r.state==='uncertain');
    if(sentMatch){
     requestId=sentMatch.id;uncertainLock=false;lockedSignature=currentSig;firstAttemptAt=Number(sentMatch.firstAt||sentMatch.at||0);expiresAt=firstAttemptAt+win;
     retryBox.hidden=true;retryConfirm.checked=false;
     blockedReason='Ta dokładnie wiadomość została już przyjęta przez dostawcę ('+new Date(sentMatch.at).toLocaleString('pl-PL',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Warsaw'})+'). Sprawdź historię sprawy — ponowna wysyłka identycznej treści jest zablokowana.';
     feedback.className='case-mail-feedback is-uncertain';feedback.setAttribute('role','alert');feedback.textContent=blockedReason;
     syncSendState();return;
    }
    if(activeMatch){
     const fAt=Number(activeMatch.firstAt||activeMatch.at||0),exp=fAt+win;
     requestId=activeMatch.id;firstAttemptAt=fAt;expiresAt=exp;lockedSignature=currentSig;
     if(now>=exp){
      uncertainLock=false;retryBox.hidden=true;retryConfirm.checked=false;
      blockedReason='Upłynął bezpieczny okres utrzymywania klucza wysyłki przez dostawcę dla poprzedniej niepewnej próby tej wiadomości. Ponowienie groziłoby duplikatem — sprawdź panel dostawcy lub zmień treść przed nową wysyłką.';
      feedback.className='case-mail-feedback is-uncertain';feedback.setAttribute('role','alert');feedback.textContent=blockedReason;
      syncSendState();return;
     }
     blockedReason='';uncertainLock=true;retryBox.hidden=false;
     if(!preserveLocalFeedback){
      retryConfirm.checked=false;
      feedback.className='case-mail-feedback is-uncertain';feedback.setAttribute('role','alert');
      feedback.textContent=activeMatch.state==='pending'
       ?'Dla tej wiadomości trwała lub nie została rozstrzygnięta wcześniejsza próba wysyłki. Zachowano pierwotny klucz — sprawdź historię sprawy i panel dostawcy przed ewentualnym ponowieniem.'
       :'Poprzednia próba wysyłki tej samej wiadomości miała nieznany wynik. Zachowano pierwotny klucz — sprawdź historię sprawy i panel dostawcy przed ewentualnym ponowieniem.';
     }
     syncSendState();return;
    }
    if(uncertainLock&&currentSig===lockedSignature){
     blockedReason='';syncSendState();return;
    }
    blockedReason='';uncertainLock=false;lockedSignature='';firstAttemptAt=0;expiresAt=0;retryConfirm.checked=false;retryBox.hidden=true;
    requestId=crypto.randomUUID();
    if(!preserveLocalFeedback){feedback.className='case-mail-feedback';feedback.setAttribute('role','status');feedback.textContent=''}
    syncSendState();
   };
   const prevSelectChange=select.onchange;
   let lastAutoSubject=subjectInput.value;
   select.onchange=()=>{
    if(prevSelectChange)prevSelectChange();
    const nextAuto=defaultSubject();
    if(!subjectInput.value.trim()||subjectInput.value===lastAutoSubject){subjectInput.value=lastAutoSubject=nextAuto}
    void syncHistoryMatch();
   };
   const markMailDirty=()=>{
    dirty=text.value!==initialBody||subjectInput.value!==initialSubject;
    void syncHistoryMatch();
   };
   sendBtn.onclick=async()=>{
    await syncHistoryMatch(true);
    if(sendingMail||sentUnrecorded||blockedReason||!mailState?.ready||(uncertainLock&&!retryConfirm.checked))return;
    const subject=subjectInput.value.trim(),message=text.value.trim();
    if(subject.length<3||message.length<3){
     feedback.className='case-mail-feedback is-rejected';
     feedback.setAttribute('role','alert');feedback.textContent='Wpisz temat (min. 3 znaki) i treść wiadomości.';return;
    }
    const expectedRecipient=actualRecipient();
    const currentSig=signature();
    if(!firstAttemptAt||lockedSignature!==currentSig){
     firstAttemptAt=Date.now();expiresAt=firstAttemptAt+keyWindowMs();
    }
    sendingMail=true;sendBtn.disabled=true;subjectInput.disabled=text.disabled=select.disabled=retryConfirm.disabled=true;
    feedback.className='case-mail-feedback';
    feedback.setAttribute('role','status');feedback.textContent='Wysyłam wiadomość…';
    try{
     const out=await send('/api/admin/inquiries-v2/reply','POST',{leadId:item.id,requestId,subject,message,expectedRecipient});
     changed=true;dirty=false;uncertainLock=false;lockedSignature='';blockedReason='';retryBox.hidden=true;retryConfirm.checked=false;
     if(out.historySaved===false){
      sentUnrecorded=true;
      feedback.className='case-mail-feedback is-uncertain';
      feedback.setAttribute('role','alert');
      feedback.textContent=out.warning||'Dostawca poczty przyjął wiadomość, ale nie potwierdzono zapisu w historii sprawy. Odśwież kartę i sprawdź logi przed kolejną próbą.';
      syncSendState();
      return;
     }
     exitPage();resetToTop();
     await load(null,out.duplicate?'Ta wiadomość była już wcześniej przyjęta przez dostawcę (brak duplikatu).':'Wiadomość przyjęta przez dostawcę poczty (nie potwierdza doręczenia).');
    }catch(err){
     if(err.session)return;
     if(err.requestId)requestId=err.requestId;
     if(err.firstAt)firstAttemptAt=err.firstAt;
     if(err.expiresAt)expiresAt=err.expiresAt;
     feedback.setAttribute('role','alert');
     const isBlocked=err.outcome==='blocked'||err.blocked||err.expired;
     const isUncertain=err.network||err.outcome==='uncertain'||err.inProgress||err.retryWithOriginalKey||err.status===502||err.status===504;
     if(isBlocked||isUncertain){
      const fp=await replyFingerprint([item.id,expectedRecipient,mailState.replyTo||'',subject,message]);
      if(fp){
       const rec={id:requestId,fingerprint:fp,firstAt:firstAttemptAt,at:Date.now(),state:err.inProgress?'pending':'uncertain'};
       serverReplies=[...serverReplies.filter(r=>r.id!==requestId),rec];
      }
     }
     if(isBlocked){
      uncertainLock=false;lockedSignature=currentSig;retryConfirm.checked=false;retryBox.hidden=true;
      blockedReason=err.message||'Upłynął bezpieczny okres utrzymywania klucza wysyłki przez dostawcę. Sprawdź panel dostawcy.';
      feedback.className='case-mail-feedback is-uncertain';
      feedback.textContent=blockedReason;
     }else if(isUncertain){
      // Keep exact same requestId and firstAttemptAt only for identical lead+recipient+replyTo+subject+body; block blind retry.
      blockedReason='';uncertainLock=true;lockedSignature=currentSig;retryConfirm.checked=false;retryBox.hidden=false;
      feedback.className='case-mail-feedback is-uncertain';
      feedback.textContent=err.message||'Nieznany wynik wysyłki (błąd połączenia). Wiadomość mogła zostać już przyjęta — zachowano pierwotny klucz; sprawdź historię i panel dostawcy przed ponowieniem.';
     }else{
      blockedReason='';uncertainLock=false;lockedSignature='';firstAttemptAt=0;expiresAt=0;retryConfirm.checked=false;retryBox.hidden=true;
      requestId=crypto.randomUUID();
      feedback.className='case-mail-feedback is-rejected';
      feedback.textContent='Odmowa wysyłki: '+(err.message||'Wiadomość nie została przyjęta.')+' Treść pozostała w edytorze.';
     }
    }finally{
     sendingMail=false;
     if(sendBtn.isConnected){
      subjectInput.disabled=text.disabled=select.disabled=retryConfirm.disabled=false;
      syncSendState();
     }
    }
   };
   show('Napisz e-mail',[metaBox,labelled('Temat',subjectInput),labelled('Szablon',select),labelled('Treść wiadomości',text),retryBox,actionRow,feedback,note],null,subjectInput);
   const initialBody=text.value,initialSubject=subjectInput.value;
   f.oninput=f.onchange=e=>{if(e.target!==retryConfirm)markMailDirty()};
   void (async()=>{
    try{
     const [statusRes,freshLead]=await Promise.all([
      api('/api/admin/inquiries-v2/reply-status'),
      api('/api/admin/inquiries-v2?lead='+encodeURIComponent(item.id)).catch(()=>null)
     ]);
     mailState=statusRes;
     if(Array.isArray(freshLead)&&freshLead[0]?.meta&&Array.isArray(freshLead[0].meta.replies)){
      serverReplies=freshLead[0].meta.replies.slice();
     }
     if(!metaBox.isConnected)return;
     const parts=[];
     if(mailState.ready){
      if(mailState.testMode){
       parts.push(el('p','Odbiorca z karty: '+item.email,'case-mail-card-email'));
       const actual=el('p','','case-mail-actual');
       actual.append(el('strong','Faktyczny odbiorca (TEST): '),mailState.forcedRecipient);
       parts.push(actual);
      }else{
       const actual=el('p','','case-mail-actual');
       actual.append(el('strong','Odbiorca: '),item.email);
       parts.push(actual);
      }
      parts.push(el('p',mailState.replyTo?'Odpowiedzi zwrotne (Reply-To): '+mailState.replyTo+' · bez synchronizacji z panelem.':'Brak osobnego Reply-To (VIKI_REPLY_TO) — odpowiedzi trafią na adres nadawcy.','hint'));
     }else{
      parts.push(el('p','Odbiorca z karty: '+item.email,'case-mail-card-email'));
      const blocked=el('p',mailState.reason||'Wysyłka e-mail z panelu jest niedostępna.','case-mail-blocked');
      blocked.setAttribute('role','alert');
      parts.push(blocked);
     }
     metaBox.replaceChildren(...parts);
     await syncHistoryMatch();
    }catch(err){
     if(err.session||!metaBox.isConnected)return;
     stateBanner.setAttribute('role','alert');
     stateBanner.className='case-mail-blocked';
     stateBanner.textContent='Nie udało się sprawdzić konfiguracji wysyłki. Spróbuj ponownie później.';
     sendBtn.disabled=true;
    }
   })();
  }
  function openQuote(){
   const decision=el('select');decision.setAttribute('aria-label','Decyzja klienta');
   decision.add(new Option('Bez zmiany etapu',status));
   for(const i of [4,5,6,8])if(i!==n&&i>=n)decision.add(new Option(({4:'Przygotowuję wycenę',5:'Potwierdzam wysłanie wyceny',6:'Klient zaakceptował ofertę',8:'Rezygnacja'})[i],statuses[i]));
   const reasonWrap=field('reason'),reasonInput=fields.reason;
   const syncReason=()=>{
    const closing=decision.value===statuses[8];
    reasonWrap.hidden=!closing;
    reasonInput.disabled=!closing;
   };
   decision.onchange=()=>{propose(decision.value);syncReason()};
   syncReason();
   show('Wycena i zamówienie',[field('quote'),field('order'),labelled('Decyzja klienta',decision),reasonWrap],'Zapisz wycenę');
  }
  function openReopen(){
   const target=el('select');target.setAttribute('aria-label','Etap po ponownym otwarciu');
   const activeStages=statuses.slice(1,7);
   const prior=[...item.history].reverse().find(h=>activeStages.includes(h.status))?.status||'Do kontaktu';
   for(const s of activeStages)target.add(new Option(s,s));
   target.value=prior;
   target.onchange=()=>propose(target.value);
   const reasonNote=item.meta.reason?el('p','Dotychczasowy powód rezygnacji: '+item.meta.reason,'hint'):null;
   show('Ponowne otwarcie sprawy',[el('p','Wybierz etap, na który sprawa ma wrócić do Aktywnych i na pulpit. Historia oraz wcześniejszy powód pozostaną zapisane.'),reasonNote,labelled('Etap po ponownym otwarciu',target)],'Potwierdź ponowne otwarcie',target);
   propose(target.value);
   dirty=false;
  }
  function finishVisit(v){
   const remaining=pendingFits.filter(x=>x.id!==v.id);
   const isLast=remaining.length===0;
   const summaryText=[v.date,v.time,v.note].filter(Boolean).join(' · ');
   const infoText=isLast
    ?'To ostatni aktywny montaż. Po zapisaniu sprawa przejdzie do zakończonych.'
    :'Pozostają jeszcze aktywne montaże ('+remaining.length+'), więc sprawa pozostanie na etapie W realizacji.';
   show(isLast?'Zakończ montaż':'Zakończ wybrany montaż',[el('p',summaryText),el('p',infoText),field('notes')],isLast?'Potwierdź zakończenie':'Potwierdź zakończenie montażu');
   editFitting(v.id);
   fields.installState.value='Wykonany';
   if(isLast)propose(statuses[7]);
  }
  function finish(){
   if(pendingFits.length===1){finishVisit(pendingFits[0]);return}
   show('Zakończ montaż',[el('p','Po zapisaniu sprawa przejdzie do zakończonych.'),field('notes')],'Potwierdź zakończenie');
   propose(statuses[7]);
  }
  let undoAction;
  if(notice&&undo&&undo.revision===item.revision){
   undoAction=button('Cofnij','secondary');
   undoAction.onclick=async()=>{
    if(saving||!confirm('Przywrócić poprzedni status i pola sprawy? Historia rozmów i potwierdzenie prośby o opinię zostaną zachowane. Niezapisane zmiany zostaną pominięte.'))return;
    saving=true;undoAction.disabled=true;f.inert=true;clearTimeout(toastTimer);
    try{await send('/api/admin/inquiries-v2','PUT',undo);dirty=false;resetToTop('status');await load(null,'Przywrócono poprzednie pola sprawy.')}
    catch(e){notice=e.message;noticeUntil=Date.now()+10000;undoAction.disabled=false;f.inert=false;showToast(notice,noticeUntil,undoAction);undoAction.focus({preventScroll:true})}
    finally{saving=false}
   };
  }
  showToast(notice,noticeUntil,undoAction);
  const hasPhone=!!(item.phone&&/\d/.test(item.phone));
  const telHref=hasPhone?'tel:'+item.phone.replace(/[^+0-9]/g,''):'';
  const hasEmail=!!(item.email&&/^[^\s<>?&#]+@[^\s<>?&#]+\.[^\s<>?&#]+$/.test(item.email));
  const quick=el('div','','case-links'),next=el('div','','case-next'),history=el('section','','case-log');
  if(hasPhone){const tel=el('a','Zadzwoń','secondary');tel.href=telHref;quick.append(tel)}
  if(reply?.querySelector('button'))action(quick,'Napisz',openMessage);
  action(quick,'Notatka',openNote);
  action(quick,'Rozmowa',openCall);
  home.append(quick);
  const stamp=t=>t?.date?[t.date,t.time,t.state].filter(Boolean).join(' · '):'Brak terminu';
  const ask=()=>show('Podziękowanie i opinia',[thanks,review],'Zapisz');
  const candidates=[
   ['Pierwszy kontakt','Zapisz rozmowę',openCall],
   [item.reminder?'Kontakt · '+item.reminder:'Skontaktuj się','Zapisz notatkę z rozmowy',openCall],
   ['Ustal termin pomiaru','Umów pomiar',()=>openVisit()],
   m.state==='Odwołany'?['Pomiar odwołany','Umów ponownie',()=>openVisit(false,true)]:m.date&&!m.state?['Pomiar · '+stamp(m),'Pomiar wykonany',()=>{
    show('Potwierdź wykonanie pomiaru',[el('p',stamp(m)),field('notes')],'Zapisz wykonanie');
    fields.state.value='Wykonany';fields.state.dispatchEvent(new Event('change',{bubbles:true}));
   }]:['Ustal termin pomiaru','Umów pomiar',()=>openVisit()],
   ['Przygotuj wycenę','Wycena i wysyłka',()=>openQuote()],
   ['Decyzja klienta','Zapisz decyzję',()=>openQuote()],
   pendingFits.length>1?['Montaże · '+pendingFits.length+' zaplanowane','Zobacz terminy',openInstalls]:
   pendingFits.length===1?['Montaż · '+stamp(pendingFits[0]),'Zakończ montaż',finish]:['Zaplanuj montaż','Wybierz termin',()=>openVisit(true)],
   ['Montaż zakończony','Pokaż podziękowanie',ask],
   ['Sprawa zamknięta','Przejdź do historii',()=>{history.scrollIntoView({block:'start'});history.focus({preventScroll:true})}]
  ];
  const [heading,label,fn]=n<3&&m.state==='Odwołany'?['Pomiar odwołany','Umów ponownie',()=>openVisit(false,true)]:candidates[n];
  next.append(el('small','Następny krok'),el('h3',heading));
  if(n===1&&m.state!=='Odwołany'){
   const contactStep=el('div','','case-contact-step');
   if(hasPhone&&(!hasEmail||item.preference!=='email')){
    const number=el('p','','case-contact-value');number.append(el('strong',item.phone.trim()));
    const callLink=el('a','Zadzwoń','case-contact-primary');callLink.href=telHref;
    contactStep.append(number,callLink);
    if(hasEmail){
     contactStep.append(el('p','E-mail: '+item.email.trim(),'case-contact-alt'));
     action(contactStep,'Napisz e-mail',openMessage,'case-contact-secondary');
    }
   }else if(hasEmail){
    const address=el('p','','case-contact-value');address.append(el('strong',item.email.trim()));
    contactStep.append(address);
    action(contactStep,'Napisz e-mail',openMessage,'case-contact-primary');
    if(hasPhone){
     const callLink=el('a','Zadzwoń','case-contact-secondary');callLink.href=telHref;
     contactStep.append(el('p','Telefon: '+item.phone.trim(),'case-contact-alt'),callLink);
    }
   }else{
    contactStep.append(el('p','Brak zapisanego numeru telefonu i adresu e-mail.','case-contact-missing'));
   }
   action(contactStep,'Zapisz notatkę z rozmowy',openCall,'case-contact-note');
   next.append(contactStep);
  }else if(n===8){
   const closedStep=el('div','','case-contact-step');
   if(item.meta.reason){
    const r=el('p','','case-closed-reason');r.append(el('strong','Powód rezygnacji: '),item.meta.reason);
    closedStep.append(r);
   }else{
    closedStep.append(el('p','Nie wpisano powodu rezygnacji.','case-contact-missing'));
   }
   action(closedStep,label,fn);
   action(closedStep,'Otwórz sprawę ponownie',openReopen,'case-contact-secondary');
   next.append(closedStep);
  }else if(n===6&&pendingFits.length>0){
   const fitStep=el('div','','case-next-actions');
   action(fitStep,label,fn);
   const addNext=action(fitStep,'Zaplanuj kolejny montaż',()=>openVisit(true),'case-contact-secondary');
   addNext.disabled=installations.length>=60;
   next.append(fitStep);
  }else{
   action(next,label,fn);
  }
  if(reminderStamp){
   const remInfo=el('span','Przypomnienie: '+reminderStamp,'case-reminder-date');
   if(reminderNote)remInfo.append(el('span',' · '+reminderNote,'case-reminder-note'));
   statusArea.append(remInfo);
  }
  function toggleActions(open){actions.hidden=!open;more.setAttribute('aria-expanded',String(open))}
  more.onclick=()=>toggleActions(actions.hidden);
  anchor.onkeydown=e=>{
   if(e.key==='Escape'&&!actions.hidden){e.preventDefault();e.stopPropagation();toggleActions(false);more.focus()}
  };
  f.addEventListener('click',e=>{if(!actions.hidden&&!anchor.contains(e.target))toggleActions(false)});
  if(n===8)action(actions,'Otwórz sprawę ponownie',openReopen);
  action(actions,'Archiwizuj sprawę',()=>{
   show('Archiwizacja',[el('p','Sprawa zniknie z pulpitu. Znajdziesz ją w archiwum zapytań.')],'Potwierdź archiwizację');
   archive.checked=true;
  });
  if(n===6&&!pendingFits.length)action(actions,'Zakończ montaż',finish);
  home.append(next);
  const info=el('section','','case-info');
  info.append(el('h3',item.notify_status==='manual'?'Temat rozmowy':'Zapytanie klienta'),el('p',item.message,'message'));
  const context=[item.dimensions&&'Wymiary: '+item.dimensions,item.requested&&'Termin: '+item.requested,item.preference==='phone'?'Prosi o telefon':hasEmail?'Kontakt e-mail':''].filter(Boolean);
  if(context.length)info.append(el('p',context.join(' · ')));
  if(item.notes)info.append(el('h3','Prywatne notatki'),el('p',item.notes,'message'));
  if(item.inspirations.length){
   info.append(el('h3','Dołączone inspiracje'));
   for(const x of item.inspirations)info.append(inquiryInspiration(x));
  }
  if(item.files.length){
   clientPhotos=createClientAttachments(item);
   info.append(clientPhotos.node);
  }

  history.setAttribute('aria-label','Historia kontaktu');history.tabIndex=-1;history.append(el('h3','Historia kontaktu'));
  const events=[{time:item.created_at,text:item.notify_status==='manual'?'Dodano sprawę':'Otrzymano zapytanie'},
   ...item.history.map(h=>h.status
    ?{time:h.time,text:'Status · '+h.status,detail:h.closureReason?'Powód: '+h.closureReason:''}
    :{time:h.time,text:h.event||'Zdarzenie',detail:h.detail||''}),
   ...(item.meta.calls||[]).map(c=>({time:c.at,text:'Rozmowa · '+c.text})),
   ...(item.meta.replies||[]).filter(r=>r.state==='sent'||r.state==='uncertain'||r.state==='pending').map(r=>({time:r.at,text:(r.state==='sent'?'E-mail przyjęty przez dostawcę · ':r.state==='pending'?'E-mail · próba w toku / niepotwierdzona · ':'E-mail · nieznany wynik wysyłki · ')+r.subject+' → '+r.to}))];
  for(const ev of events.sort((a,b)=>b.time-a.time)){
   const row=el('div');row.append(el('time',new Date(ev.time).toLocaleString('pl-PL',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Warsaw'})),el('p',ev.text));
   if(ev.detail)row.append(el('small',ev.detail,'case-history-detail'));
   history.append(row);
  }
  function openClient(){
   const detailsList=[item.phone,item.email,item.source,item.town].filter(Boolean).map(text=>el('p',text));
   show('Dane klienta i sprawy',[...detailsList,labelled('Priorytet',fields.priority),...details.querySelectorAll('p')],'Zapisz priorytet');
  }
  const shortDate=t=>t?.date?stamp(t):'Brak terminu';
  const canRebook=m.state==='Odwołany'&&n<7;
  row('Pomiar',canRebook?'Odwołany · Umów ponownie':shortDate(m),()=>openVisit(false,canRebook));
  if(m.date&&!m.state){
   const mStrip=el('div','','case-visit-strip case-visit-strip-home');
   const moveM=action(mStrip,'Przesuń',()=>openVisit(false,false),'secondary case-visit-btn');
   moveM.setAttribute('aria-label','Przesuń pomiar');
   const cancelM=action(mStrip,'Odwołaj',cancelMeasurement,'danger case-visit-btn');
   cancelM.setAttribute('aria-label','Odwołaj pomiar');
   home.append(mStrip);
  }
  row('Wycena',item.meta.quote?item.meta.quote+' zł':'Nie wpisano',()=>openQuote());
  const installSummary=installations.length>1?'Terminy: '+installations.length+(pendingFits.length?' · '+stamp(pendingFits[0]):''):
   shortDate(installations[0]);
  row('Montaż',installSummary,openInstalls);
  if(pendingFits.length){
   const fitList=el('div','','case-home-visits');
   for(const v of pendingFits){
    const itemBox=el('div','','case-visit-item');
    const info=el('div','','case-visit-meta');
    info.append(el('strong',[v.date,v.time].filter(Boolean).join(' · ')));
    const extra=[v.note,v.address].filter(Boolean).join(' · ');
    if(extra)info.append(el('small',extra));
    const strip=el('div','','case-visit-strip');
    if(n===6&&pendingFits.length>1){
     const doneBtn=action(strip,'Zakończ',()=>finishVisit(v),'case-visit-btn');
     doneBtn.setAttribute('aria-label','Zakończ montaż '+v.date+' '+v.time);
    }
    const moveBtn=action(strip,'Przesuń',()=>openVisit(true,false,v.id),'secondary case-visit-btn');
    moveBtn.setAttribute('aria-label','Przesuń montaż '+v.date+' '+v.time);
    const cancelBtn=action(strip,'Odwołaj',()=>cancelInstallation(v),'danger case-visit-btn');
    cancelBtn.setAttribute('aria-label','Odwołaj montaż '+v.date+' '+v.time);
    itemBox.append(info,strip);
    fitList.append(itemBox);
   }
   home.append(fitList);
  }
  if(item.notes)row('Prywatna notatka',item.notes.slice(0,42)+(item.notes.length>42?'…':''),openNote);
  home.append(history);
  dialog.scrollTop=position;
  const previous=focusAfterSave?(focusAfterSave==='status'?current:nameButton):[...home.querySelectorAll('button,a,select')][originIndex];
  focusAfterSave='';
  if(previous)previous.focus({preventScroll:true});
  if(proposal){
   if(proposal===statuses[3])openVisit();
   propose(proposal);
  }else if(eventKind===2)openReminder();
  else if(eventKind===1){
   if(day||installId)openVisit(true,false,installId);
   else openInstalls();
  }else if(eventKind===0)openVisit();
  if(eventKind===2&&day&&(!item.reminder||item.reminder===day||confirm('Zmienić dzień kontaktu na '+day+'?'))){
   fields.reminder.value=day;fields.reminder.dispatchEvent(new Event('input',{bubbles:true}));dirty=false;
  }
 }
 await load();
}
function leadForm(item,shortcuts,onSaved){
 function shortcut(text,panel,target){
  const jump=button(text,'secondary');
  jump.onclick=()=>{
   panel.open=true;
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'center'});
  };
  shortcuts.append(jump);
 }
 const f=el('form','','work-form'),status=el('select'),meeting=el('details'),archive=el('input'),label=el('label','Archiwizuj','check');
 status.name='status';status.setAttribute('aria-label','Status zgłoszenia');
 for(const s of workStatuses())status.add(new Option(s,s));status.value=item.status||'Nowe';
 archive.dataset.archive='';archive.type='checkbox';archive.checked=!!item.archived;label.prepend(archive);
 function optional(name,title,type,value,max){
  const l=field(name,title,type,value||'',max);l.lastChild.required=false;return l;
 }
 const m=item.meeting;
 meeting.append(el('summary',m.date?'Pomiar · '+m.date+' '+m.time:'Zaplanuj pomiar'));
 const duration=optional('duration','Czas (min)','number',m.duration||60);
 duration.lastChild.min=5;duration.lastChild.max=720;duration.lastChild.required=true;
 meeting.append(optional('day','Data','date',m.date),optional('time','Godzina w Polsce','time',m.time),duration,optional('town','Miejscowość','text',m.town??item.town,100),optional('address','Adres','text',m.address,160),optional('description','Opis','textarea',m.description,500));
 shortcut(m.date?'Otwórz pomiar':'Ustal pomiar',meeting,meeting.querySelector('[name=day]'));
 const state=el('select');state.name='state';state.setAttribute('aria-label','Stan pomiaru');
 for(const s of ['','Wykonany','Odwołany'])state.add(new Option(s||'Planowany',s));
 state.value=m.state||'';
 const buffer=optional('buffer','Dojazd przed pomiarem (min)','number',m.buffer||0);
 buffer.lastChild.min=0;buffer.lastChild.max=240;meeting.append(state,buffer);
 if(m.date&&!m.state)meeting.append(el('p','Eksport obejmuje ostatnio zapisany termin.'),appointment(item,m));
 const save=el('button','Zapisz obsługę'),msg=el('p');save.dataset.saveWork='';msg.setAttribute('role','status');
 if(meetingPicks.length){
  const attach=button('Dodaj wybór ze spotkania do notatek ('+meetingPicks.length+')','secondary');
  attach.onclick=()=>{
   const notes=f.elements.notes;
   const content=notes.value+'\nInspiracje ze spotkania: '+meetingPicks.map(id=>'/galeria.html?foto='+id).join(' ');
   if(content.length>4000){msg.textContent='Skróć notatki przed dodaniem wyboru.';return}
   notes.value=content.trim();attach.disabled=true;f.dataset.picks=meetingPicks.join(',');
  };f.append(attach);
 }
 const review=el('input'),reviewLabel=el('label','Przygotowano prośbę o opinię','check');
 review.type='checkbox';review.name='review';review.checked=!!item.meta.review;review.disabled=review.checked;reviewLabel.prepend(review);
 if(item.status==='Zakończone'){
  const message=el('p','Dziękuję za współpracę. Czy zechcą Państwo podzielić się opinią o wykonanych meblach?');
  if(item.meta.review)message.textContent='Prośba już przygotowana · '+new Date(item.meta.review).toLocaleDateString('pl-PL');
  f.append(message,reviewLabel);
 }
 const meta=item.meta,details=el('details'),priority=el('select');
 priority.name='priority';priority.setAttribute('aria-label','Priorytet');
 for(const name of ['','Pilne','Zwykły','Niski'])priority.add(new Option(name||'Priorytet',name));
 priority.value=meta.priority||'';
 details.append(el('summary','Kontakt i wycena'),priority,optional('contact','Dodaj wpis z rozmowy','textarea','',500),optional('quote','Wycena (zł)','text',meta.quote,11),optional('order','Przyjęte zamówienie (zł)','text',meta.order,11),optional('reason','Powód zamknięcia','text',meta.reason,240));
 for(const call of [...meta.calls||[]].reverse())details.append(el('p',new Date(call.at).toLocaleString('pl-PL')+' · '+call.text));
 const summary=el('details'),missing=[!item.town&&'W jakiej miejscowości planowany jest montaż?',!item.dimensions&&'Jakie są orientacyjne wymiary?',!item.requested&&'Jaki termin byłby dogodny?'].filter(Boolean);
 summary.append(el('summary','Dane z formularza i pytania pomocnicze'),el('p',[cats[item.category],item.town,item.dimensions,item.requested].filter(Boolean).join(' · ')||'Brak danych projektu.'),el('p',missing.join(' ')));
 f.append(status,optional('notes','Prywatne notatki','textarea',item.notes,4000),optional('reminder','Przypomnij o kontakcie','date',item.reminder),meeting,details,summary,label,save,msg);
 if(item.history.length){
  const h=el('details');h.append(el('summary','Historia statusów'));
  for(const x of item.history)h.append(el('p',new Date(x.time).toLocaleString('pl-PL')+' · '+(x.status||x.event||'Zdarzenie')+(x.detail?' ('+x.detail+')':'')));f.append(h);
 }
 if(onSaved){
  const ins={},section=el('details'),state=el('select');
  state.name='installState';state.setAttribute('aria-label','Stan montażu');
  for(const name of ['','Wykonany','Odwołany'])state.add(new Option(name||'Planowany',name));
  state.value=ins.state||'';
  const minutes=optional('installMinutes','Czas montażu (min)','number',ins.minutes||240);
  minutes.lastChild.min=5;minutes.lastChild.max=1440;
  section.append(el('summary','Montaż'),optional('installDay','Data montażu','date',ins.date),optional('installTime','Godzina montażu','time',ins.time),minutes,optional('installAddress','Adres montażu','text',ins.address,160),optional('installNote','Ustalenia','textarea',ins.note,500),state);
  const remNoteField=optional('reminderNote','Opis przypomnienia (opcjonalny)','textarea',m.reminderNote,240);
  remNoteField.lastChild.rows=2;
  remNoteField.lastChild.placeholder='Krótki opis do terminu (oddzielny od prywatnej notatki klienta)';
  f.append(section,optional('reminderTime','Godzina kontaktu (opcjonalna)','time',m.reminderTime),remNoteField);
 }
 const updateStage=caseProgress(item,f,save);
 f.onsubmit=async e=>{
  e.preventDefault();if(save.disabled)return;updateStage();const d=Object.fromEntries(new FormData(f));save.disabled=true;
  try{
   const extra={};
   if(onSaved){
    if((d.reminderTime||d.reminderNote?.trim())&&!d.reminder)throw Error('Wybierz dzień przypomnienia albo usuń godzinę i opis.');
    extra.reminderTime=d.reminderTime;
    extra.reminderNote=d.reminderNote?.trim()||'';
    const change=f.fittingChange?.();
    if(change){
     extra.installs=change.all;
     extra.installChange=change.visit.id;
    }
   }
   const reasonValue=d.status==='Zamknięte'&&!f.elements.reason.disabled?(d.reason??''):(item.meta.reason||'');
   const result=await send('/api/admin/inquiries-v2','PUT',{id:item.id,revision:item.revision||0,status:d.status,meta:{review:review.checked,priority:d.priority,quote:d.quote,order:d.order,reason:reasonValue,contact:d.contact},notes:d.notes,reminder:d.reminder,archived:archive.checked,meeting:{...extra,state:d.state,buffer:Number(d.buffer),date:d.day,time:d.time,duration:Number(d.duration),town:d.town,address:d.address,description:d.description}});
   if(f.dataset.picks===meetingPicks.join(','))meetingPicks=[];
   try{if(onSaved)onSaved(result);else{await loadInbox();flash('Zapisano obsługę zapytania.')}}catch{flash('Sprawa zapisana. Nie udało się odświeżyć listy. Odśwież zapytania.',true)}
  }catch(err){msg.textContent=err.message+' Wpisane zmiany są nadal w tym formularzu.'}finally{save.disabled=false}
 };
 const hasEmail=item.email&&/^[^\s<>?&#]+@[^\s<>?&#]+\.[^\s<>?&#]+$/.test(item.email);
 if(hasEmail){
  const reply=el('details'),select=el('select'),body=el('textarea'),launch=button('Otwórz szkic w programie pocztowym','secondary');
  reply.append(el('summary','Przygotuj odpowiedź'));
  const templates={'Po montażu i opinia':'Dziękuję za współpracę przy montażu. Czy zechcą Państwo podzielić się opinią o wykonanych meblach?','Potwierdzenie':'Dziękuję za zapytanie. Zapoznam się z opisem i wrócę z odpowiedzią.','Wymiary':'Czy mogę prosić o przybliżone wymiary zabudowy?','Zdjęcia':'Czy mogę prosić o zdjęcia miejsca na zabudowę?','Pomiar':'Kiedy możemy umówić się na pomiar?','Termin':'Proponowany termin to … Czy będzie odpowiedni?','Po montażu':'Dziękuję za zaufanie i współpracę przy montażu.','Opinia':'Czy zechcą Państwo podzielić się opinią o wykonanych meblach?'};
  if(onSaved&&m.date&&!m.state)templates['Potwierdzenie pomiaru']='Potwierdzam termin pomiaru '+m.date+' o godz. '+m.time+'.';
  for(const k of Object.keys(templates))select.add(new Option(k,k));
  select.setAttribute('aria-label','Szablon');body.setAttribute('aria-label','Treść odpowiedzi');
  select.value=item.status==='Zakończone'?'Po montażu i opinia':'Potwierdzenie';
  let lastChoice=select.value,lastText='';
  select.onchange=()=>{
   if(body.value!==lastText&&!confirm('Zastąpić edytowaną wiadomość wybranym szablonem?')){select.value=lastChoice;return}
   lastChoice=select.value;
   body.value=lastText='Dzień dobry,\n\n'+templates[lastChoice]+'\n\nPiotr Jedziniak';
  };select.onchange();
  launch.onclick=()=>location.href='mailto:'+encodeURIComponent(item.email)+'?body='+encodeURIComponent(body.value);
  shortcut('Napisz odpowiedź',reply,body);
  reply.append(select,body);if(hasEmail)reply.append(launch);f.append(reply);
 }
 return f;
}

async function overview(){
 const box=q('#overview'),loading=el('p','Wczytuję plan dnia…');
 loading.setAttribute('role','status');
 box.replaceChildren(loading);
 quick.hidden=true;quick.open=false;
 try{
  const data=await api('/api/admin/studio');
  if(!box.contains(loading))return;
  if(!Array.isArray(data.tasks)||!/^\d{4}-\d{2}-\d{2}$/.test(data.today)
    ||data.tasks.some(t=>!t.id||!t.status||!('reminder' in t)||!('day' in t)||!('state' in t)))throw Error();
  const view=document.createDocumentFragment();
  todayPanel(view,data);
  box.replaceChildren(view);quick.hidden=false;
 }catch(e){
  if(e.session||!box.contains(loading))return;
  const message=el('p','Nie udało się pobrać planu dnia. Sprawdź połączenie i spróbuj ponownie.');
  message.setAttribute('role','alert');
  const retry=button('Spróbuj ponownie','secondary');
  retry.onclick=overview;
  box.replaceChildren(message,retry);
 }
}
q('#period-show').onclick=()=>report(true).catch(e=>flash(e.message,true));
async function report(custom=false){
 const box=q('#report');box.replaceChildren();
 const params=custom?new URLSearchParams({from:q('#period-from').value,to:q('#period-to').value}):new URLSearchParams({days:q('#period').value});
 const d=await api('/api/admin/studio?'+params),c=d.current,p=d.prior;
 const rows=[['Zapisane zapytania',c.inquiries,p.inquiries]];
 const summary=el('div','','admin-stat-strip');
 for(const [label,current,previous] of [['Zapytania',c.inquiries,p.inquiries],['Wpisane zamówienia',c.orders,p.orders]]){
  const item=el('div');item.append(el('strong',String(current??0)),el('span',label),el('small','Poprzedni okres: '+(previous??0)));summary.append(item);
 }
 box.append(summary);
 for(const k of ['sources','transitions']){
  for(const label of new Set([...Object.keys(c[k]),...Object.keys(p[k])]))rows.push([(k==='sources'?'Źródło · ':'Status · ')+label,c[k][label]||0,p[k][label]||0]);
 }
 box.append(el('p',d.since+' – '+d.until+' · w nawiasie poprzedni okres od '+d.previous),el('p','Formularz i wpisy ręczne. Liczymy zmiany statusu i zdarzenia, bez identyfikowania osób.'));
 for(const [label,n,old] of rows){
  const line=el('p',label+' · '+n+' ('+old+') '),bar=el('meter');
  bar.max=Math.max(n,old,1);bar.value=n;bar.setAttribute('aria-label',label);line.append(bar);box.append(line);
 }
 if(c.orders)box.append(el('p','Wpisana wartość zamówień dla spraw z tego okresu · '+(c.cents/100).toLocaleString('pl-PL')+' zł ('+c.orders+' wpisów). Suma nie oznacza przychodu.'));
 if(c.contacted)box.append(el('p','Średnio do pierwszego wpisu rozmowy · '+Math.round(c.minutes/c.contacted)+' min ('+c.contacted+' spraw)'));
 const download=button('CSV porównania','secondary');
 download.onclick=()=>downloadFile('\uFEFFMiara;'+d.since+' do '+d.until+';Poprzedni od '+d.previous+'\r\n'+rows.map(r=>r.join(';')).join('\r\n'),'porownanie.csv','text/csv;charset=utf-8');
 box.append(download);
 if(!d.events.length)box.append(el('p','Brak zarejestrowanych zdarzeń strony.'));
 for(const x of d.events.sort((a,b)=>b.n-a.n))box.append(el('p',[x.event,cats[x.category],x.title,x.n].filter(Boolean).join(' · ')));
}
async function assistantUI(){
 const info=await api('/api/admin/assistant');
 let box=q('#copy-ai');
 if(!box){box=el('details');box.id='copy-ai';q('#templates').after(box)}
 box.replaceChildren(el('summary',info.enabled?'Szkice AI · '+info.model:'AI wyłączona · dostępne szablony lokalne'));
 box.append(el('p','Dziś · '+info.calls+' prób · rezerwacja '+info.reserved+' z '+info.budget+' centów USD.'));
 if(!info.enabled){box.append(el('p','Do aktywacji potrzebne są zgoda na przetwarzanie danych, klucz i limity serwera.'));return}
 const run=button('Przygotuj szkic w OpenAI','secondary'),image=el('input'),label=el('label','Dołącz wybrane zdjęcie publiczne','check'),output=el('div');
 image.type='checkbox';label.prepend(image);if(info.vision)box.append(label);
 box.append(el('p','Zaznacz jedno zdjęcie opublikowanej realizacji. Sprawdź, czy tytuł, kategoria, kolory, styl, układ i tagi nie zawierają danych prywatnych. Ton wybierz w szablonach.'),run,output);
 for(const event of info.history)box.append(el('small',new Date(event.created).toLocaleString('pl-PL')+' · '+event.status+' · '+(event.tokens??'–')+' tokenów'),el('br'));
 run.onclick=()=>busy(run,async()=>{
  const ids=chosen();
  if(ids.length!==1)throw Error('Zaznacz jedno ujęcie realizacji.');
  if(!confirm('Przekazać do OpenAI publiczne cechy realizacji'+(image.checked?' i zdjęcie #'+ids[0]:' bez zdjęcia')+'? Potwierdzam brak danych prywatnych i zgodę na koszt próby.'))return;
  let result;
  try{result=await send('/api/admin/assistant','POST',{operation:crypto.randomUUID(),photo:ids[0],image:image.checked,consent:true,tone:q('#tone').value})}
  catch(e){if(e.session)throw e}
  if(result?.status!=='review'){
   q('#templates').open=true;suggest();output.textContent='Brak wyniku AI. Sprawdź limit i format zdjęcia. Użyj szablonów lokalnych.';return;
  }
  output.replaceChildren(el('p','Sugestie do sprawdzenia. Zweryfikuj każdą cechę przed użyciem.'));
  for(const [name,value] of Object.entries(result.draft)){
   const l=field('proposal-'+name,({title:'Tytuł',summary:'W skrócie',description:'Opis',tags:'Tagi',colors:'Kolory',layout:'Układ',style:'Styl',alt:'Widoczne detale',seoTitle:'Tytuł SEO',seoDescription:'Opis SEO',facebook:'Facebook',google:'Google'})[name],'textarea',value,2000);
   l.lastChild.required=false;output.append(l);
   if(name==='facebook'){
    const use=button('Przenieś do edytora posta','secondary');
    use.onclick=()=>{facebookForm.elements.message.value=l.lastChild.value;renderPost()};output.append(use);
   }
  }
 });
}
async function publications(){
 await Promise.all([loadFacebookTarget(),loadFacebookGallery(),assistantUI()]);
 await postHistory();
}
function renderPost(){
 const preview=q('#post-preview');
 preview.replaceChildren(el('p',facebookForm.elements.message.value||'Wpisz treść posta.','message'));
 const selection=[...fbBox.querySelectorAll('input:checked')].map(x=>x.closest('label'));
 selection.forEach((card,i)=>{
  const row=el('div','','project-row'),b=button('W górę','secondary');b.disabled=i===0;
  b.onclick=()=>{selection[i-1].before(card);facebookCount()};
  row.append(card.querySelector('img').cloneNode(),el('span',String(i+1)),b);preview.append(row);
 });
}
async function postHistory(){
 const {history,drafts}=await api('/api/admin/studio');
 const list=q('#drafts'),receipts=q('#receipts');
 list.textContent=drafts.length?'':'Brak szkiców.';receipts.textContent=history.length?'':'Brak zapisanych publikacji.';
 for(const draft of drafts){
  const b=button('','desk-row draft-row'),copy=el('span');
  copy.append(el('strong',shortLine(draft.message)||'Szkic bez opisu'),el('small','Wczytaj do edycji'));
  const arrow=el('span','›','desk-chevron');arrow.setAttribute('aria-hidden','true');b.append(copy,arrow);
  b.onclick=async()=>{
   if(facebookForm.elements.message.value&&!confirm('Zastąpić bieżącą treść i wybór zdjęć?'))return;
   facebookForm.elements.message.value=draft.message;
   fbBox.querySelectorAll('input').forEach(x=>x.checked=false);
   const ids=JSON.parse(draft.ids);
   if(ids.length)try{addLibrary((await api('/api/admin/library?ids='+ids.join(','))).items)}catch(e){flash(e.message,true);return}
   for(const id of ids){
    const c=fbBox.querySelector('input[value="'+id+'"]');
    if(c){c.checked=true;fbBox.append(c.closest('label'))}
   }
   facebookCount();
   settingMessage(facebookStatus,chosen().length===ids.length?'Wczytano szkic.':'Brakuje zdjęć. Sprawdź wybór.',chosen().length!==ids.length);
   revealControl(facebookForm.elements.message);
  };
  list.append(b);
 }
 for(const x of history){
  const ok=x.phase==='published';
  receipts.append(el('p',new Date(x.created_at*1000).toLocaleString('pl-PL')+' · '+(ok?'Opublikowano':'Sprawdź na stronie przed ponowieniem')+' · zdjęcia '+x.batch_key));
  if(ok&&/^https:\/\/(www\.)?facebook\.com\//.test(x.permalink)){
   const a=el('a','Otwórz post');a.href=x.permalink;a.target='_blank';a.rel='noopener';receipts.append(a);
  }
  if(ok)for(const id of x.batch_key.split(',')){
   const c=[...fbBox.querySelectorAll('input')].find(x=>x.value===id)?.closest('label');
   if(c&&!c.querySelector('small'))c.append(el('small','Już publikowano'));
  }
 }
}
function suggest(){
 const facts=q('#facts').value.trim(),dest=q('#suggestions');
 dest.textContent=facts?'':'Dodaj krótki opis potwierdzonych szczegółów.';
 if(!facts)return;
 const tone=q('#tone').selectedIndex;
 for(const text of [
  ['Zajrzyj do pracowni. ','Detal w centrum uwagi. ','Szczegóły zabudowy — ',''][tone]+facts,
  facts+'\n\n'+['Co sprawdziłoby się u Ciebie?','Zapraszamy do rozmowy o projekcie.','Zapytaj o rozwiązania do swojego wnętrza.','Napisz do nas.'][tone]
 ]){
  const use=button('Użyj tekstu','secondary');
  use.onclick=()=>{facebookForm.elements.message.value=text;renderPost()};
  dest.append(el('p',text,'message'),use);
 }
}

function presentationOptions(){
 const box=q('#show-projects');
 if(!box)return;
 const selected=new Set([...box.querySelectorAll('input:checked')].map(input=>input.value));
 box.replaceChildren();
 for(const a of photos.filter(a=>a.project?.published&&!a.archivedAt&&a.project.position===0)){
  const l=el('label',a.project.title,'check'),c=el('input');c.type='checkbox';c.value=a.project.slug;c.checked=selected.has(c.value);l.prepend(c);box.append(l);
 }
 if(!box.childElementCount){box.textContent='Najpierw opublikuj realizację.';return}
 const start=button('Otwórz pokaz','secondary');
 start.onclick=()=>{
  const slugs=[...box.querySelectorAll(':checked')].map(x=>x.value);
  if(!slugs.length||slugs.length>20)return flash('Wybierz od 1 do 20 realizacji.',true);
  if(meetingPicks.length&&!confirm('Zastąpić poprzedni wybór ze spotkania?'))return;
  const sesja=crypto.randomUUID();
  meetingBus?.close();meetingPicks=[];meetingBus=new BroadcastChannel(sesja);
  meetingBus.onmessage=e=>{
   if(!Array.isArray(e.data))return;
   meetingPicks=photos.filter(x=>x.project?.published&&slugs.includes(x.project.slug)&&e.data.includes(x.id)).map(x=>x.id);
   meetingBus.postMessage('ok');
   flash('Odebrano zdjęcia: '+meetingPicks.length+'. Otwórz Zapytania i dodaj wybór w odpowiedniej notatce.');
  };
  window.open('/prezentacja.html#'+new URLSearchParams({sesja,projekty:slugs.join(',')}),'_blank','noopener,noreferrer');
 };
 box.append(start,el('p','Zostaw panel otwarty. Po pokazie przekaż wybór, wróć do Zapytania i zapisz go w notatkach.','hint'));
}

const quick=q('#desk-actions');
function closeQuick(){
 quick.open=false;quick.querySelector('summary').focus({preventScroll:true});
}
document.addEventListener('click',e=>{if(!quick.contains(e.target))quick.open=false});
quick.onkeydown=e=>{if(e.key==='Escape')closeQuick()};
quick.onfocusout=e=>{if(e.relatedTarget&&!quick.contains(e.relatedTarget))quick.open=false};
quick.querySelectorAll('[data-hash]').forEach(a=>a.onclick=e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 closeQuick();
 window.addEventListener('hashchange',async()=>{
  await panelReady;
  if(location.hash===a.dataset.hash)revealControl(q(a.dataset.target));
 },{once:true});
 location.hash=a.dataset.hash;
});
let deskMode,calendarView={date:'',range:0,type:-1,month:''};
function todayPanel(box,data){
 const {today,tasks}=data;
 const operational=tasks.filter(x=>x.status!=='Zamknięte');
 const fresh=operational.filter(x=>x.status==='Nowe');
 const due=operational.filter(x=>x.reminder&&x.reminder<=today).sort((a,b)=>a.reminder.localeCompare(b.reminder));
 const late=due.filter(x=>x.reminder<today);
 const planned=operational.filter(x=>x.day&&!x.state).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time));
 const visits=planned.filter(x=>x.day===today);
 const appointments=[
  ...visits.map(t=>({t,time:t.time})),
  ...operational.flatMap(t=>taskFittings(t).filter(v=>v.date===today&&!v.state).map(v=>({t,v,time:v.time})))
 ].sort((a,b)=>(a.time||'').localeCompare(b.time||''));
 const dateLabel=d=>d===today?'Dziś':new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'short',year:d.slice(0,4)!==today.slice(0,4)?'numeric':undefined,timeZone:'UTC'}).format(new Date(d));
 const counters=el('div','','desk-counts'),columns=el('div','','desk-columns');
 const queue=el('article','','card'),schedule=el('article','','card');
 const heading=el('h3','Do zrobienia'),meetings=el('h3','Terminy dziś'),scheduleSoon=el('article','','card desk-upcoming');
 const rows=el('div'),dates=el('div'),calendar=el('div','','desk-calendar'),day=el('input'),range=el('select'),list=el('div');
 const clear=button('Wróć do widoku','secondary');
 queue.append(heading,rows);schedule.append(meetings,dates);
 columns.append(schedule,queue);box.append(counters,clear,columns,scheduleSoon);
 const upcomingHeading=el('h3','Najbliższe terminy'),upcomingRows=el('div');
 scheduleSoon.append(calendar);
 let filter='';
 function go(task){customerCard(task)}
 const bar=el('div','','command-bar command-switch'),plan=button('Plan dnia','secondary'),board=button('Tablica','secondary');
 bar.setAttribute('role','group');bar.setAttribute('aria-label','Widok pulpitu');
 const addCase=q('#desk-case'),cal=button('Kalendarz','secondary'),grid=el('div','','command-grid'),panel=el('section','','command-panel');
 const search=el('input'),stage=el('select'),tools=el('div','','command-tools');
 search.type='search';search.placeholder='Szukaj sprawy';search.setAttribute('aria-label',search.placeholder);
 stage.setAttribute('aria-label','Etap sprawy');
 const groups=[['Nowe',0],['Rozmowa',1,2],['Pomiar',3],['Wycena',4,5],['Realizacja',6],['Zakończone',7],['Zamknięte',8]];
 const statuses=workStatuses();
 const groupOf=t=>groups.findIndex(([, ...ids])=>ids.includes(statuses.indexOf(t.status)));
 const active=tasks.filter(t=>groupOf(t)>=0&&groupOf(t)<5);
 stage.add(new Option('W toku ('+active.length+')',''));
 groups.forEach(([s],i)=>stage.add(new Option(s,i)));
 tools.append(search,stage);panel.append(tools,grid);bar.append(board,plan,cal);
 counters.before(bar);columns.before(panel);
 function popup(title){
  const dialog=el('dialog','','command-dialog'),close=button('Zamknij','secondary'),top=el('div','','command-bar');
  top.append(el('h3',title),close);dialog.append(top);document.body.append(dialog);
  close.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();return dialog;
 }
 function saved(dialog){
  dialog.close();if(location.hash==='#pulpit'||!location.hash)overview();
 }
 addCase.onclick=()=>{
  closeQuick();
  const dialog=popup('Dodaj sprawę po rozmowie'),form=manualCase(()=>saved(dialog));
  form.open=true;dialog.append(form);form.querySelector('input').focus();
 };
 function changeStage(task,index){customerCard(task,'',statuses[groups[index][1]])}
 let dragging;
 function drawBoard(){
  grid.replaceChildren();
  const query=search.value.trim().toLocaleLowerCase('pl');
  const matches=tasks.filter(t=>[t.name,t.town,t.place,cats[t.category],t.status].join(' ').toLocaleLowerCase('pl').includes(query));
  grid.classList.toggle('single',!!stage.value);
  groups.forEach(([name],i)=>{
   if(stage.value?Number(stage.value)!==i:i>=5)return;
   const lane=el('section','','command-lane'),title=el('h3',name);
   const items=matches.filter(t=>groupOf(t)===i).sort((a,b)=>deadline(a).localeCompare(deadline(b)));
   function deadline(t){return [t.reminder,!t.state&&t.day].filter(Boolean).sort()[0]||'9999'}
   title.append(el('span',String(items.length)));lane.append(title);
   lane.ondragover=e=>{if(dragging&&groupOf(dragging)!==i)e.preventDefault()};
   lane.ondrop=e=>{e.preventDefault();if(dragging&&groupOf(dragging)!==i)changeStage(dragging,i);dragging=null};
   for(const task of items){
    const card=button('','command-card'),info=el('small',[task.place||task.town,task.status].filter(Boolean).join(' · '));
    card.append(el('strong',[task.name||'Bez imienia',cats[task.category]].filter(Boolean).join(' · ')),info);
    if(task.reminder)card.append(el('span',[(task.reminder<today?'Zaległe · ':'Kontakt · ')+dateLabel(task.reminder),task.reminderTime,task.reminderNote].filter(Boolean).join(' · '),task.reminder<today?'past':''));
    const fits=taskFittings(task).filter(v=>!v.state).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    if(fits.length)card.append(el('span','Montaż · '+dateLabel(fits[0].date)+' '+fits[0].time+(fits.length>1?' · +'+(fits.length-1):'')));
    if(task.day&&!task.state)card.append(el('span','Pomiar · '+dateLabel(task.day)+' '+(task.time||'')));
    card.onclick=()=>go(task);card.draggable=true;
    card.ondragstart=e=>{dragging=task;e.dataTransfer.setData('text/plain','Sprawa');e.dataTransfer.effectAllowed='move'};
    card.ondragend=()=>dragging=null;
    lane.append(card);
   }
   if(!items.length)lane.append(el('small',query?'Brak wyników':'Brak spraw'));
   grid.append(lane);
  });
 }
 search.oninput=stage.onchange=drawBoard;
 let hideTermPlanner=()=>{};
 function switchMode(value){
  if(value!=='calendar')hideTermPlanner();
  const show=value==='board';
  panel.hidden=!show;columns.hidden=value!=='plan';scheduleSoon.hidden=value!=='calendar';
  counters.hidden=value==='calendar';cal.setAttribute('aria-pressed',String(value==='calendar'));
  plan.setAttribute('aria-pressed',String(value==='plan'));board.setAttribute('aria-pressed',String(show));
  bar.style.setProperty('--desk-view',String(show?0:value==='plan'?1:2));
  q('.desk-heading h2').textContent=show?'Sprawy według etapu':value==='calendar'?'Kalendarz pracowni':'Dzisiaj w pracowni';
  if(show)drawBoard();
 }
 function mode(){return deskMode??'plan'}
 plan.onclick=()=>{deskMode='plan';filter='';render()};
 board.onclick=()=>{deskMode='board';filter='';render()};
 cal.onclick=()=>{deskMode='calendar';filter='';render()};
 q('#desk-measure').onclick=()=>{
  closeQuick();cal.click();kind.selectedIndex=0;populate();range.selectedIndex=0;
  if(!day.value||!day.validity.valid)setDate(today,true);else draw();
  openTermPlanner();
 };
 const filters=[['new','Nowe zapytania',fresh],['today','Terminy dziś',appointments],['late','Zaległe przypomnienia',late]];
 function select(value){
  filter=value;render();
  const target=filter==='today'?meetings:filter?heading:counters.firstChild;
  target.tabIndex=filter?-1:0;target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
 }
 clear.onclick=()=>select('');
 for(const [id,title,items] of filters){
  const b=button('','desk-count');
  b.dataset.filter=id;
  b.append(el('strong',String(items.length)),el('span',title),el('span','→'));
  b.lastChild.setAttribute('aria-hidden','true');
  const first=items[0];
  if(first){
   const row=first.t||first;
   const line=el('small',[id==='today'?first.time:id==='late'?dateLabel(first.reminder):'',row.name,id==='today'?(first.v?'Montaż':'Pomiar'):cats[row.category]].filter(Boolean).join(' · '));
   b.children[1].append(line);
  }
  b.title='Pokaż listę · '+title;
  b.onclick=()=>select(filter===id?'':id);
  counters.append(b);
 }
 function entry(parent,task,label,when,date,visit){
  const row=button('','desk-row'),copy=el('span'),chevron=el('span','›','desk-chevron');
  const stamp=el(date?'time':'small',when);
  const time=visit?visit.time:task.time;
  if(date)stamp.dateTime=time?date+'T'+time:date;
  if(date)copy.append(stamp,el('strong',task.name||'Bez imienia'));
  else copy.append(el('strong',task.name||'Bez imienia'),stamp);
  if(label)copy.append(el('span',[label,!date&&cats[task.category]].filter(Boolean).join(' · ')));
  const note=visit?visit.note:date?task.meeting_description:(task.reminder?task.reminderNote:'');
  if(note)copy.append(el('span',note,'desk-meeting-note'));
  chevron.setAttribute('aria-hidden','true');
  row.dataset.eventKey=task.id+':'+(visit?'1:'+visit.id:date?'0:'+date:'2:'+(task.reminder||''));
  row.onclick=()=>go(task);
  row.append(copy,chevron);parent.append(row);
 }
 function render(){
  switchMode(filter?'plan':mode());
  clear.hidden=!filter;clear.textContent=mode()==='board'?'Wróć do tablicy':'Pokaż cały plan';
  for(const b of counters.children)b.setAttribute('aria-pressed',String(filter===b.dataset.filter));
  rows.replaceChildren();dates.replaceChildren();

  queue.hidden=filter==='today';schedule.hidden=!!filter&&filter!=='today';
  columns.classList.toggle('filtered',!!filter);
  heading.textContent=filter==='new'?'Nowe zapytania':filter==='late'?'Zaległe przypomnienia':'Do zrobienia';

  const actions=new Map();
  function add(task,label){
   if(!actions.has(task))actions.set(task,[]);
   actions.get(task).push(label);
  }
  function followUp(label,items,dest){
   if(!items.length||filter)return;
   if(!dest){for(const x of items)add(x,label);return}
   const link=el('a',label+' · '+items.length,'desk-link');
   link.href='#'+dest;rows.append(link);
  }
  if(filter==='new')fresh.forEach(x=>add(x,'Nowe zapytanie'));
  if(filter==='late')late.forEach(x=>add(x,'Przypomnienie'));
  followUp('Przypomnienie',due);
  followUp('Odpowiedz na zapytanie',fresh);
  followUp('Skontaktuj się',operational.filter(x=>x.status==='Do kontaktu'&&!x.reminder));
  for(const [task,labels] of actions){
   const when=task.reminder?(task.reminder<today?'Zaległe · ':'')+dateLabel(task.reminder)+' '+(task.reminderTime||''):'Bez terminu';
   entry(rows,task,labels.join(' · '),when);
  }
  if(!filter){
   followUp('Zaktualizuj termin',data.expired?[1]:[],'ustawienia');
  }
  if(!filter){
   const later=operational.filter(x=>x.reminder>today&&!actions.has(x)).sort((a,b)=>a.reminder.localeCompare(b.reminder));
   if(later.length)rows.append(el('h3','Później'));
   for(const t of later)entry(rows,t,'Przypomnienie',[dateLabel(t.reminder),t.reminderTime].filter(Boolean).join(' '));
  }
  if(!rows.childElementCount)rows.append(el('p',filter?'Brak spraw w tym widoku.':'Brak aktywnych zadań.'));
  for(const {t,v,time} of appointments){
   if(!v){showMeeting(dates,t);continue}
   const event=events.find(e=>e.t===t&&e.k===1&&e.key===v.id);
   const label=[v.address||t.place||t.town||'Bez adresu',event&&clash(event)&&'Możliwa kolizja terminów'].filter(Boolean).join(' · ');
   const timing=[dateLabel(today),time||'Cały dzień',v.minutes&&v.minutes+' min'].filter(Boolean).join(' · ');
   entry(dates,t,label,timing,today,v);
   dates.lastChild.firstChild.prepend(el('span','Montaż','desk-event-kind install'));
  }
  schedule.classList.toggle('empty-day',!dates.childElementCount);
  if(!dates.childElementCount){
   dates.append(el('p','Na dziś nie ma zaplanowanych pomiarów ani montaży.'));
   const next=events.find(e=>e.d>today&&e.k!==2&&e.t.status!=='Zamknięte');
   if(next&&!filter){
    dates.append(el('h4','Najbliższy termin'));
    eventRow(dates,next);
   }
  }
 }
 function showMeeting(parent,task){
  const event=events.find(e=>e.t===task&&e.k===0);
  const overlap=event&&clash(event);
  const place=[task.meeting_address,task.town].filter(Boolean).join(', ')||'Bez adresu';
  const timing=[task.time,task.duration&&task.duration+' min'].filter(Boolean).join(' · ');
  entry(parent,task,[place,overlap&&'Możliwa kolizja terminów'].filter(Boolean).join(' · '),[dateLabel(task.day),timing].filter(Boolean).join(' · '),task.day);
  const kind=el('span','Pomiar','desk-event-kind');
  parent.lastChild.firstChild.prepend(kind);
 }
 const types=['Pomiar','Montaż','Przypomnienie'];
 const events=[];
 for(const t of tasks){
  if(t.day&&!t.state)events.push({t,k:0,d:t.day,h:t.time,l:t.duration||60,buffer:t.buffer||0,note:t.meeting_description,place:t.meeting_address});
  for(const v of taskFittings(t))if(!v.state)events.push({t,k:1,d:v.date,h:v.time,l:v.minutes,note:v.note,place:v.address,key:v.id});
  if(t.reminder&&t.status!=='Zamknięte')events.push({t,k:2,d:t.reminder,h:t.reminderTime||'',note:t.reminderNote||''});
 }
 events.sort((a,b)=>(a.d+a.h).localeCompare(b.d+b.h));
 const byDate=new Map();
 for(const event of events){
  if(!byDate.has(event.d))byDate.set(event.d,[]);
  byDate.get(event.d).push(event);
 }
 const ms=86400000,iso=n=>new Date(n).toISOString().slice(0,10),offset=d=>(new Date(d).getUTCDay()+6)%7;
 const fmt=(d,options)=>new Date(d).toLocaleDateString('pl-PL',{timeZone:'UTC',...options});
 const title=d=>fmt(d,{weekday:'long',day:'numeric',month:'long'});
 const stamp=e=>Date.parse(e.d+'T'+e.h+'Z')/60000;
 function clash(e){
  if(!e.l)return false;
  return events.some(x=>x!==e&&x.l&&stamp(e)-(e.buffer||0)<stamp(x)+x.l&&stamp(x)-(x.buffer||0)<stamp(e)+e.l);
 }
 function eventRow(parent,e){
  const row=button('','cal-event type-'+e.k),time=el('time',e.h||'Cały dzień'),copy=el('span');
  time.dateTime=e.h?e.d+'T'+e.h:e.d;
  copy.append(el('b',types[e.k]),el('strong',[e.t.name||'Bez imienia',cats[e.t.category]].filter(Boolean).join(' · ')));
  const extra=[e.place,e.k===0?e.t.town||e.t.place:e.t.place,e.l&&e.l+' min'].filter(Boolean).join(' · ');
  if(extra)copy.append(el('small',extra));
  if(e.note)copy.append(el('small',e.note));
  if(clash(e))copy.append(el('strong','Możliwa kolizja terminów','past'));
  row.append(time,copy,el('span','›'));
  row.dataset.eventKey=e.t.id+':'+e.k+':'+(e.key||e.d);
  row.onclick=()=>go(e.t);parent.append(row);
 }
 render();
 day.type='date';day.value=calendarView.date||today;day.min='1000-01-01';day.max='9999-12-31';day.setAttribute('aria-label','Data kalendarza');
 range.setAttribute('aria-label','Okres kalendarza');
 for(const s of ['Dzień','Tydzień','Miesiąc'])range.add(new Option(s,s));
 range.selectedIndex=calendarView.range;
 let monthFirst=calendarView.month||day.value.slice(0,8)+'01',type=calendarView.type;
 const month=el('section','','cal-month'),agenda=el('section','','cal-agenda'),stack=el('div','','cal-agenda-stack'),barMonth=el('div','','cal-month-bar');
 const caption=el('h3'),back=button('‹','secondary'),forward=button('›','secondary');
 back.setAttribute('aria-label','Poprzedni miesiąc w siatce');forward.setAttribute('aria-label','Następny miesiąc w siatce');
 const monthGrid=el('div','','cal-grid'),week=el('div','','cal-week'),calFilters=el('div','','cal-filters');
 calFilters.setAttribute('role','group');calFilters.setAttribute('aria-label','Rodzaj wydarzeń');
 for(const name of ['Pn','Wt','Śr','Cz','Pt','So','Nd'])week.append(el('span',name));
 barMonth.append(caption,back,forward);month.append(barMonth,week,monthGrid);
 const controls=el('div','','cal-controls');controls.append(day,range);
 const period=el('h3','','cal-heading'),jump=button('+ Termin','secondary'),top=el('div','','cal-top');
 const nav=el('div','','cal-day-nav'),previous=button('←','secondary'),following=button('→','secondary'),now=button('Dziś','secondary');
 nav.setAttribute('role','group');nav.setAttribute('aria-label','Nawigacja po terminach');
 nav.append(previous,now,following);
 const counts=el('p','','cal-count');
 period.setAttribute('aria-live','polite');
 period.id='calendar-agenda-title';
 agenda.setAttribute('aria-labelledby',period.id);
 top.append(period,jump);agenda.append(top,nav,controls,calFilters,counts,list);
 const upcoming=el('section','','cal-next');
 upcoming.append(upcomingHeading,upcomingRows);
 stack.append(agenda,upcoming);calendar.append(stack,month);
 const newEvent=el('div','','cal-new'),kind=el('select'),choice=el('select'),picker=el('label'),prepare=button('Przygotuj pomiar','secondary');
 kind.setAttribute('aria-label','Rodzaj terminu');
 for(const [i,t] of types.entries())kind.add(new Option(t,i));
 const selectedTask=()=>tasks.find(t=>t.id===choice.value);
 function sync(){prepare.disabled=!choice.value||!day.value||!day.validity.valid;jump.disabled=!day.value||!day.validity.valid}
 function populate(){
  const k=kind.selectedIndex,previous=choice.value;
  const available=tasks.filter(x=>x.status!=='Zamknięte'&&(x.status!=='Zakończone'||k===2));
  picker.replaceChildren(document.createTextNode(['Nowy pomiar','Montaż','Przypomnienie'][k]+' na wybrany dzień'),choice);
  choice.replaceChildren(new Option('Wybierz sprawę',''));
  for(const x of available){
   const fitCount=k===1?taskFittings(x).length:0;
   if(k===1&&fitCount>=60)continue;
   const existing=k===1?(fitCount?fitCount+' w terminarzu':''):[x.day,'',x.reminder][k];
   choice.add(new Option([x.name||'Bez imienia',x.place,cats[x.category],existing&&(k===1?'Montaże: ':'ustalono ')+existing,'#'+String(x.id).slice(-5)].filter(Boolean).join(' · '),x.id));
  }
  if([...choice.options].some(o=>o.value===previous))choice.value=previous;
  prepare.textContent=['Przygotuj pomiar','Przygotuj montaż','Przygotuj przypomnienie'][k];sync();
 }
 prepare.onclick=()=>{
  const selected=selectedTask();if(!selected||!day.value||!day.validity.valid)return;
  customerCard(selected,day.value,'',kind.selectedIndex);
 };
 kind.onchange=populate;choice.onchange=sync;
 const plannerHeading=el('h3','Zaplanuj termin'),plannerBar=el('div','','cal-new-bar');
 const dismiss=button('Anuluj','secondary');
 newEvent.id='calendar-term-planner';newEvent.hidden=true;
 jump.setAttribute('aria-controls',newEvent.id);jump.setAttribute('aria-expanded','false');
 hideTermPlanner=(returnFocus=false)=>{
  newEvent.hidden=true;jump.setAttribute('aria-expanded','false');
  if(returnFocus)jump.focus();
 };
 function openTermPlanner(){
  if(jump.disabled)return;
  newEvent.hidden=false;jump.setAttribute('aria-expanded','true');revealControl(kind);
 }
 jump.onclick=()=>{
  if(!newEvent.hidden){hideTermPlanner(true);return}
  openTermPlanner();
 };
 dismiss.onclick=()=>hideTermPlanner(true);
 newEvent.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hideTermPlanner(true)}
 };
 plannerBar.append(plannerHeading,dismiss);newEvent.append(plannerBar,kind,picker,prepare);
 top.after(newEvent);populate();
 function setDate(d,single=false){
  if(!d)return;
  day.value=d;if(single)range.selectedIndex=0;
  monthFirst=d.slice(0,8)+'01';draw();
 }
 for(const [i,label] of ['Wszystko','Pomiary','Montaże','Kontakt'].entries()){
  const b=button(label,'secondary type-'+(i-1));
  b.onclick=()=>{type=i-1;draw()};calFilters.append(b);
 }
 const min=Date.parse(day.min),max=Date.parse(day.max);
 const within=n=>n>=min&&n<=max;
 function shifted(d,delta,part){
  const n=Date.parse(d);
  if(part<2){const target=n+delta*(part===0?1:7)*ms;return within(target)?iso(target):''}
  const source=new Date(n),move=new Date(n);
  move.setUTCDate(1);move.setUTCMonth(move.getUTCMonth()+delta);
  if(!within(move.getTime()))return '';
  const end=new Date(move);end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);
  move.setUTCDate(Math.min(source.getUTCDate(),end.getUTCDate()));
  return iso(move.getTime());
 }
 function shiftMonth(delta){
  const target=shifted(monthFirst,delta,2);
  if(target){monthFirst=target;draw()}
 }
 back.onclick=()=>shiftMonth(-1);forward.onclick=()=>shiftMonth(1);
 previous.onclick=()=>setDate(shifted(day.value||today,-1,range.selectedIndex));
 following.onclick=()=>setDate(shifted(day.value||today,1,range.selectedIndex));
 now.onclick=()=>setDate(today,true);
 function draw(){
  sync();list.replaceChildren();monthGrid.replaceChildren();upcomingRows.replaceChildren();
  const valid=!!day.value&&day.validity.valid,d=valid?day.value:today,idx=range.selectedIndex;
  calendarView={date:d,range:idx,type,month:monthFirst};
  const first=monthFirst,start=Date.parse(first)-offset(first)*ms,end=new Date(first);
  end.setUTCMonth(end.getUTCMonth()+1);
  caption.textContent=fmt(first,{month:'long',year:'numeric'});
  back.disabled=!shifted(first,-1,2);forward.disabled=!shifted(first,1,2);
  const scope=['dzień','tydzień','miesiąc'][idx];
  previous.setAttribute('aria-label','Poprzedni '+scope);following.setAttribute('aria-label','Następny '+scope);
  previous.disabled=!valid||!shifted(d,-1,idx);following.disabled=!valid||!shifted(d,1,idx);
  const matches=e=>type<0||type===e.k;
  for(const [i,b] of [...calFilters.children].entries())b.setAttribute('aria-pressed',String(i===type+1));
  const size=Math.ceil((end-start)/ms/7)*7;
  for(let i=0;i<size;i++){
   const n=start+i*ms;
   if(!within(n)){monthGrid.append(el('span'));continue}
   const key=iso(n),a=(byDate.get(key)||[]).filter(matches);
   const b=button('','cal-day'+(key.slice(0,7)===first.slice(0,7)?'':' outside'));
   b.dataset.date=key;b.setAttribute('aria-pressed',String(valid&&key===d));
   if(key===today)b.setAttribute('aria-current','date');
   b.setAttribute('aria-label',title(key)+' · '+(a.map(e=>types[e.k]).join(', ')||'brak wydarzeń'));
   const dots=el('span','','cal-dots');
   for(const k of new Set(a.map(e=>e.k)))dots.append(el('i','','type-'+k));
   b.append(el('span',String(Number(key.slice(-2)))),dots);
   b.onclick=()=>{setDate(key,true);monthGrid.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};
   monthGrid.append(b);
  }
  upcoming.hidden=true;
  if(!valid){period.textContent='Wybierz prawidłową datę';counts.textContent='';return}
  const monday=Date.parse(d)-offset(d)*ms,weekEnd=Math.min(max,monday+6*ms);
  period.textContent=idx===0?(d===today?'Dziś · ':'')+title(d):idx===1?dateLabel(iso(Math.max(min,monday)))+' – '+dateLabel(iso(weekEnd)):fmt(d,{month:'long',year:'numeric'});
  const selected=events.filter(e=>matches(e)&&(idx===0?e.d===d:idx===1?Date.parse(e.d)>=monday&&Date.parse(e.d)<=weekEnd:e.d.slice(0,7)===d.slice(0,7)));
  counts.textContent=selected.length===1?'1 termin':selected.length%10>=2&&selected.length%10<=4&&!(selected.length%100>=12&&selected.length%100<=14)?selected.length+' terminy':selected.length+' terminów';
  let last='';
  for(const e of selected){
   if(idx&&last!==e.d)list.append(el('h4',title(e.d)));
   eventRow(list,e);last=e.d;
  }
  if(!last)list.append(el('p',type<0?(idx===0?'Brak terminów tego dnia.':'Brak terminów w wybranym okresie.'):'Brak terminów dla tego filtra.'));
  const later=events.filter(e=>matches(e)&&e.d>=today&&(idx===0?e.d>d:idx===1?Date.parse(e.d)>weekEnd:e.d.slice(0,7)>d.slice(0,7)));
  upcoming.hidden=!later.length;
  last='';
  for(const e of later.slice(0,5)){if(last!==e.d)upcomingRows.append(el('h4',title(e.d)));eventRow(upcomingRows,e);last=e.d}
 }
 day.onchange=()=>{if(day.value&&day.validity.valid)monthFirst=day.value.slice(0,8)+'01';draw()};
 range.onchange=draw;day.oninput=sync;draw();
}

window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
window.addEventListener('offline',()=>flash('Brak połączenia. Nie zamykaj formularza. Zmiany wymagają zapisu po powrocie sieci.',true));
window.addEventListener('online',()=>flash('Połączenie wróciło. Sprawdź zapis przed ponowieniem.'));
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('/admin/panel-sw.js',{scope:'/admin/',updateViaCache:'none'}).then(reg=>{
  function offer(){
   if(!reg.waiting||!reg.active||q('#update-panel'))return;
   const update=button('Nowa wersja · odśwież panel','secondary');update.id='update-panel';
   update.onclick=()=>{
    if(!confirm('Odświeżyć panel? Niezapisane zmiany zostaną utracone.'))return;
    if(!reg.waiting)return location.reload();
    reg.waiting.addEventListener('statechange',e=>{if(e.target.state==='activated')location.reload()});
    reg.waiting.postMessage('update');
   };
   feed.after(update);
  }
  offer();reg.onupdatefound=()=>reg.installing?.addEventListener('statechange',offer);
 }).catch(()=>{const note=el('small','Tryb instalacji panelu jest niedostępny.','install-note');feed.after(note)});
}

openPanel();
