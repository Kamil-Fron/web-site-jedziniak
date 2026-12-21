function renderPreview(sectionId, images, link) {
  const container = document.getElementById(sectionId);
  if (!container) return;
  container.innerHTML = '';
  const limited = Array.isArray(images) ? images.slice(0, 2) : [];

  if (!limited.length) return;
  container.replaceChildren();container.classList.remove('unavailable');
  container.classList.toggle('is-real',images.every(x=>!/^zdjęcie przykładowe:/i.test(x.alt)));
  if (typeof link === 'string') {
    const wrapperLink = container.closest('a');
    if (wrapperLink) {
      wrapperLink.href = link;
    }
  }

  limited.forEach(image => {
    const img = document.createElement('img');
    img.src = image.src;
    img.removeAttribute('srcset');
    img.alt = image.alt || 'Realizacja Vikimeble';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 480;
    img.height = 360;
    container.appendChild(img);
  });
}

async function loadPreviews() {
  const sections = [
    { category: 'kuchnia', sectionId: 'kuchnia-preview', link: '/galeria.html?kategoria=kuchnia' },
    { category: 'salon', sectionId: 'salon-preview', link: '/galeria.html?kategoria=salon' },
    { category: 'lazienka', sectionId: 'lazienka-preview', link: '/galeria.html?kategoria=lazienka' },
    { category: 'sypialnia', sectionId: 'sypialnia-preview', link: '/galeria.html?kategoria=sypialnia' },
    { category: 'inne', sectionId: 'inne-preview', link: '/galeria.html?kategoria=inne' }
  ];

  try {
    const response=await fetch('/api/categories');
    if(!response.ok)return;
    const data=await response.json();
    for(const {category,sectionId,link} of sections)if(data[category]?.length)renderPreview(sectionId,data[category],link);
  }catch{ /* Zachowaj statyczne ilustracje. */ }
}
loadPreviews();

const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('active');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.18 }) : null;

document.querySelectorAll('.reveal').forEach(el => revealObserver ? revealObserver.observe(el) : el.classList.add("active"));

const contactPhotoCache=new WeakMap();
const contactPhotoOK=file=>/\.(jpe?g|png|webp)$/i.test(file.name)&&(!file.type||/^image\/(jpeg|png|webp)$/.test(file.type))&&file.size>0&&file.size<=15000000;
function contactPhoto(file){
 if(contactPhotoCache.has(file))return contactPhotoCache.get(file);
 const task=(async()=>{
  if(!contactPhotoOK(file))throw Error('Wybierz JPG, PNG lub WebP, po maks. 15 MB przed zmniejszeniem.');
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
   let scale=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight));
   for(let attempt=0;attempt<5;attempt++){
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.80-attempt*.05));
    if(blob&&blob.size<=450000)return blob;
    scale*=.75;
   }
   throw Error('Zdjęcie jest za duże.');
  }finally{URL.revokeObjectURL(url)}
 })();
 contactPhotoCache.set(file,task);
 return task;
}
function asDataURL(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
 });
}

const contactForm = document.querySelector('.contact-form');
if (contactForm) {
  const status=contactForm.querySelector('.contact-feedback');
  const btn=contactForm.querySelector('button[type=submit]');
  const composer=setupContact(contactForm,btn);
  status.tabIndex=-1;
  contactForm.addEventListener('submit',async e=>{
    e.preventDefault(); if(btn.disabled||!composer.validate())return;
    status.dataset.state='pending';
    btn.disabled=true;btn.dataset.sending='true'; status.textContent='Zapisuję zgłoszenie…';
    try{
      const payload=new FormData(contactForm);composer.prepare(payload);
      const files=[...contactForm.elements.photos.files];
      if(files.length>3){status.textContent='Wybierz maksymalnie 3 zdjęcia.';return}
      payload.delete('photos');
      for(const [i,file] of files.entries()){
        if(!contactPhotoOK(file)){status.textContent='Wybierz JPG, PNG lub WebP, po maks. 15 MB przed zmniejszeniem.';return}
        status.textContent='Przygotowuję zdjęcie '+(i+1)+' z '+files.length+'…';
        try{payload.append('photos',await contactPhoto(file),'zdjecie-'+(i+1)+'.jpg')}
        catch{status.textContent='Nie udało się przygotować zdjęcia '+(i+1)+'. Sprawdź załączniki i spróbuj ponownie.';return}
      }
      status.textContent='Wysyłam zapytanie…';
      const r=await fetch('/api/v2/inquiry',{method:'POST',body:payload});
      const out=await r.json();
      if(!r.ok||!out.ok){status.textContent=out.error||'Nie udało się zapisać zgłoszenia.';return}
      const byPhone=payload.get('phone')&&(!payload.get('email')||payload.get('preference')==='phone');
      const cleared=composer.complete(payload.get('requestId'));
      status.dataset.state='success';
      status.textContent='Dziękujemy. Zapytanie zostało zapisane. '+(byPhone?'Oddzwonimy na podany numer.':'Odpowiemy na podany adres e-mail.')+(cleared?'':' Nowsze zmiany zostały w formularzu.');
    }catch{status.textContent='Brak potwierdzenia zapisu. Dane zostały w formularzu. Spróbuj wysłać ponownie.'}
    finally{
      delete btn.dataset.sending;btn.disabled=btn.dataset.checking==='true';
      if(status.dataset.state==='pending')status.dataset.state='error';
      if(document.activeElement===btn||document.activeElement===document.body){
        status.focus({preventScroll:true});status.scrollIntoView({block:'nearest'});
      }
    }
  });
}
function createTestimonialCard(testimonial) {
  const card = document.createElement('article');
  card.className = 'testimonial-card';

  if (testimonial.rating) {
    const ratingWrapper = document.createElement('div');
    ratingWrapper.className = 'testimonial-rating';
    const stars = document.createElement('span');
    const starCount = Math.max(1, Math.min(5, Math.round(Number(testimonial.rating)) || 0));
    stars.textContent = '★'.repeat(starCount);
    stars.setAttribute('aria-hidden', 'true');
    const sr = document.createElement('span');
    sr.className = 'visually-hidden';
    sr.textContent = `Ocena: ${starCount} na 5`;
    ratingWrapper.append(stars, sr);
    card.appendChild(ratingWrapper);
  }

  const quote = document.createElement('p');
  quote.className = 'testimonial-quote';
  const content = (testimonial.quote || '').trim();
  quote.textContent = content ? `„${content}”` : '';
  card.appendChild(quote);

  const author = document.createElement('p');
  author.className = 'testimonial-author';
  author.textContent = testimonial.author || 'Klient Vikimeble';
  card.appendChild(author);
  const meta=[testimonial.source,testimonial.day].filter(Boolean).join(' · ');
  if(meta){const line=document.createElement('small');line.textContent=meta;card.append(line)}
  for(const [href,title] of [[testimonial.original,'Źródło opinii'],[testimonial.projectSlug&&'/galeria.html?realizacja='+encodeURIComponent(testimonial.projectSlug),'Zobacz realizację']]){
    if(!href||!/^https:\/\/|^\/galeria\.html/.test(href))continue;
    const link=document.createElement('a');link.textContent=title;link.href=href;link.rel='noreferrer';card.append(document.createElement('br'),link);
  }

  return card;
}


function remainingReviewsLabel(count){
 if(count===1)return 'Pokaż 1 pozostałą opinię';
 const mod10=count%10,mod100=count%100;
 if(mod10>=2&&mod10<=4&&(mod100<12||mod100>14))return 'Pokaż '+count+' pozostałe opinie';
 return 'Pokaż '+count+' pozostałych opinii';
}
async function loadTestimonials(){
 const section=document.getElementById('testimonials'),top=document.getElementById('home-reviews'),more=document.getElementById('home-reviews-more');
 if(!section||!top||!more)return;
 try{
  const res=await fetch('/api/testimonials');
  if(!res.ok)return;
  const items=await res.json();
  if(!Array.isArray(items)||!items.length)return;
  const visibleLimit=3,rest=items.slice(visibleLimit);
  top.replaceChildren(...items.slice(0,visibleLimit).map(createTestimonialCard));
  more.querySelector('.home-review-grid').replaceChildren(...rest.map(createTestimonialCard));
  const summary=more.querySelector('summary');
  if(summary&&rest.length)summary.textContent=remainingReviewsLabel(rest.length);
  more.open=false;
  more.hidden=!rest.length;
  section.hidden=false;
 }catch{/* Nie pokazuj pustego bloku ani zastępczych opinii. */}
}
loadTestimonials();

const yearPlaceholder = document.getElementById('year');
if (yearPlaceholder) {
  yearPlaceholder.textContent = new Date().getFullYear();
}



function setupContact(form,btn){
 const {phone,email,photos,category,preference,message}=form.elements;
 const feedback=form.querySelector('.contact-feedback');
 const summary=form.querySelector('#inquiry-summary'),summaryHint=summary.textContent;
 const lengthHint=form.querySelector('#inquiry-length');
 const details=form.querySelector('#inquiry-details'),error=form.querySelector('#inquiry-contact-error');
 const photoStatus=form.querySelector('#inquiry-photo-draft'),previews=form.querySelector('.v-attachments');
 details.after(photoStatus);
 photos.setAttribute('aria-describedby',photos.getAttribute('aria-describedby')+' '+photoStatus.id);
 const fields=['message','name','phone','email','category','town','dimensions','requested'];
 const projectFields=['category','town','dimensions','requested'];
 const draftKey='viki.inquiry.form.1', photoKey='viki.inquiry.photos.1';
 const album=window.vikiInspirations,draft=album.draft;
 const params=new URLSearchParams(location.search);
 album.attach((params.get('wybor')||'').split(',').slice(0,30));
 const requestedCategory=()=>{const v=new URLSearchParams(location.search).get('zabudowa');return v==='sypialnia'?'szafa':v};
 const categories=new Set([...category.options].map(o=>o.value));
 const validCategory=value=>categories.has(value)?value:'';
 let fixedCategory=validCategory(requestedCategory()),categoryTouched=false,missing='',rows=null,pending=false;
 let requestId=crypto.randomUUID(),restoring=false,photoRevision=0,consentFor='',urls=[];
 let selectedPhotos=[],photoUnsaved=false,attachmentWarning='';
 const box=form.querySelector('#v-selection'),favorites=form.querySelector('#inquiry-favorites');
 const consent=document.createElement('input'),consentLabel=document.createElement('label');
 consent.type='checkbox';consent.id='share-notes';
 consentLabel.className='inquiry-choice';
 consentLabel.append(consent,' Przekaż pracowni wybrane detale inspiracji');
 const selectionStamp=()=>JSON.stringify([...draft]);
 function updateHints(){
  const len=message.value.trim().length;
  lengthHint.textContent=len<10?'min. 10 znaków':message.value.length+' / 3000';
  const both=!!(phone.value.trim()&&email.value.trim());
  preference.disabled=!both;
  preference.parentElement.hidden=!both;
  const count=selectedPhotos.length;
  form.querySelector('#inquiry-photo-count').textContent=count+' / 3';
  const parts=projectFields.map(key=>key==='category'?
   (category.value?category.selectedOptions[0].textContent:''):form.elements[key].value.trim()).filter(Boolean);
  if(count)parts.push(count+(count===1?' zdjęcie':' zdjęcia'));
  summary.textContent=parts.length?'Dołączone · '+parts.join(' · '):summaryHint;
 }
 function remember(edited=false){
  if(restoring)return;
  if(edited){
   requestId=crypto.randomUUID();
   if(!btn.dataset.sending)feedback.textContent='';
  }
  updateHints();
  const values=Object.fromEntries(fields.map(key=>[key,form.elements[key].value]));
  try{
   if(fields.some(key=>values[key])||draft.size||photos.files.length||details.open||categoryTouched||photoUnsaved)
    sessionStorage.setItem(draftKey,JSON.stringify({values,preference:preference.value,details:details.open,categoryTouched,fixedCategory,requestId,selection:selectionStamp(),consentFor,hadPhotos:photos.files.length>0,photoUnsaved}));
   else sessionStorage.removeItem(draftKey);
  }catch{}
 }
 function markContactError(message='',targets=[]){
  error.textContent=message;
  for(const field of [phone,email])if(targets.includes(field))field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');
 }
 const invalidEmail=()=>email.value.trim()&&(email.value.trim().length<5||!email.validity.valid||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email.value.trim()));
 const emailMessage='Wpisz poprawny adres e-mail, np. imie@domena.pl.';
 function checkText(field){
  const invalid=field.value.trim().length<field.minLength;
  const hint=form.querySelector('#'+field.name+'-error');
  hint.textContent=invalid?(field===message?'Napisz co najmniej 10 znaków.':'Podaj imię (minimum 2 znaki).'):'';
  if(invalid)field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');
  return !invalid;
 }
 form.noValidate=true;
 function validate(){
  feedback.textContent='';
  if(draft.size&&!rows){box.querySelector('button')?.focus();return false}
  const messageOK=checkText(message),nameOK=checkText(form.elements.name);
  const number=phone.value.trim(),address=email.value.trim();
  if(!number&&!address)markContactError('Podaj telefon lub adres e-mail.',[phone,email]);
  else if(number&&!/^\+?\d{7,15}$/.test(number.replace(/[ ()-]/g,'')))markContactError('Wpisz poprawny numer telefonu. Podaj od 7 do 15 cyfr.',[phone]);
  else if(invalidEmail())markContactError(emailMessage,[email]);
  else markContactError();
  if(!messageOK||!nameOK||error.textContent){
   const first=form.querySelector('[aria-invalid=true]');
   first.focus({preventScroll:true});first.scrollIntoView({block:'center'});
   return false;
  }
  return true;
 }
 function preview(){
  urls.forEach(url=>URL.revokeObjectURL(url));urls=[];previews.replaceChildren();
  selectedPhotos.forEach((file,i)=>{
   const row=document.createElement('div'),b=document.createElement('button');
   if(file.size<=15000000&&/^image\/(jpeg|png|webp)$/.test(file.type)){
    const im=new Image();im.src=URL.createObjectURL(file);urls.push(im.src);im.alt='Załącznik '+(i+1);row.append(im);
   }
   b.type='button';b.textContent='Usuń plik '+(i+1);
   b.onclick=()=>{
    commitPhotos(selectedPhotos.filter((_,j)=>j!==i));photos.focus();
   };
   row.append(b);previews.append(row);
  });
 }
 function listPhotos(){
  const dt=new DataTransfer();
  for(const file of selectedPhotos)dt.items.add(file);
  photos.files=dt.files;
 }
 const fileStamp=f=>JSON.stringify([f.name,f.type,f.size,f.lastModified]);
 function warnBeforeLeave(e){e.preventDefault();e.returnValue=''}
 function setPhotoUnsaved(value){
  if(photoUnsaved===value)return;
  photoUnsaved=value;
  if(value)window.addEventListener('beforeunload',warnBeforeLeave);
  else window.removeEventListener('beforeunload',warnBeforeLeave);
 }
 function commitPhotos(list,message=''){
  const revision=++photoRevision;
  selectedPhotos=list;attachmentWarning=message;listPhotos();preview();
  setPhotoUnsaved(true);remember(true);
  if(!list.length){
   // Store an empty snapshot atomically so an intentionally removed photo cannot reappear.
   try{sessionStorage.removeItem(photoKey);setPhotoUnsaved(false)}catch{}
   photoStatus.textContent=attachmentWarning||(photoUnsaved?'Nie udało się odświeżyć szkicu. Po wyjściu może wrócić poprzedni zapis.':'');
   remember();
   return;
  }
  photoStatus.textContent=message||'Przygotowuję zdjęcia i zachowuję je w szkicu…';
  (async()=>{
   try{
    const encoded=[];
    for(const file of list){
     if(revision!==photoRevision)return;
     try{encoded.push(await asDataURL(await contactPhoto(file)))}
     catch{
      if(revision!==photoRevision)return;
      const warning='Nie udało się odczytać jednego zdjęcia. Nie dodano go. Pozostałe zostają w formularzu.';
      commitPhotos(list.filter(x=>x!==file),warning);
      return;
     }
    }
    if(revision!==photoRevision)return;
    sessionStorage.setItem(photoKey,JSON.stringify(encoded));
    setPhotoUnsaved(false);
    photoStatus.textContent=attachmentWarning||'Zdjęcia zachowane w tym szkicu.';
   }catch{
    if(revision===photoRevision)photoStatus.textContent='Najnowszych zmian w zdjęciach nie udało się zapisać w szkicu. Zdjęcia są w formularzu, ale po wyjściu wróci poprzedni zapis.';
   }finally{
    if(revision===photoRevision)remember()
   }
  })();
 }
 function photosChanged(){
  const picked=[...photos.files];
  const known=new Set(selectedPhotos.map(fileStamp));
  const added=[];
  for(const file of picked){
   const key=fileStamp(file);
   if(!known.has(key)){known.add(key);added.push(file)}
  }
  if(!added.length){listPhotos();return}
  if(!added.every(contactPhotoOK)){
   listPhotos();photoStatus.textContent=attachmentWarning='Wybierz JPG, PNG lub WebP do 15 MB na zdjęcie. Dotychczasowe załączniki zostają.';
   return;
  }
  if(selectedPhotos.length+added.length>3){
   listPhotos();photoStatus.textContent=attachmentWarning='Możesz dołączyć maksymalnie 3 zdjęcia. Usuń któreś z wybranych, zanim dodasz następne.';
   return;
  }
  commitPhotos([...selectedPhotos,...added]);
 }
 function restore(){
  let stored,savedPhotos;
  try{
   stored=JSON.parse(sessionStorage.getItem(draftKey));savedPhotos=JSON.parse(sessionStorage.getItem(photoKey));
  }catch{return}
  restoring=true;++photoRevision;
  try{
   requestId=stored?.selection===selectionStamp()&&/^[a-f0-9-]{36}$/.test(stored.requestId)?stored.requestId:crypto.randomUUID();
   categoryTouched=stored?.categoryTouched===true;
   preference.value=stored?.preference==='phone'?'phone':'email';
   fixedCategory=validCategory(requestedCategory())||validCategory(stored?.fixedCategory);
   consentFor=typeof stored?.consentFor==='string'?stored.consentFor:'';
   for(const key of fields){
    const field=form.elements[key],value=stored?.values?.[key];
    field.value=typeof value==='string'?(key==='category'?validCategory(value):value.slice(0,field.maxLength)):'';
   }
   // The navigation intent takes precedence over a previously collapsed quick inquiry.
   details.open=location.hash==='#zaplanuj'||stored?.details===true;
   selectedPhotos=[];setPhotoUnsaved(false);photos.value='';
   photoStatus.textContent=stored?.hadPhotos||stored?.photoUnsaved?'Wybierz niezapisane zdjęcia ponownie.':'';
   if(Array.isArray(savedPhotos)&&savedPhotos.length){
    try{
     const dt=new DataTransfer();
     for(const [i,url] of savedPhotos.slice(0,3).entries()){
      if(typeof url!=='string'||url.length>600100||!url.startsWith('data:image/jpeg;base64,'))throw Error();
      const bytes=Uint8Array.from(atob(url.slice(23)),char=>char.charCodeAt(0));
      const restored=new File([bytes],'zdjecie-'+(i+1)+'.jpg',{type:'image/jpeg'});
      contactPhotoCache.set(restored,Promise.resolve(restored));dt.items.add(restored);
     }
     selectedPhotos=[...dt.files];listPhotos();
     photoStatus.textContent=stored?.photoUnsaved?'Przywrócono ostatni zapis. Niezapisane zmiany w zdjęciach wymagają ponownego wyboru.':'Zdjęcia przywrócone ze szkicu.';
    }catch{photoStatus.textContent='Wybierz zdjęcia ponownie.'}
   }
   markContactError();preview();updateHints();
  }finally{restoring=false}
 }
 photos.onchange=photosChanged;
 preference.onchange=()=>remember(true);
 form.addEventListener('input',e=>{
  if(!fields.includes(e.target.name)||e.target.name==='category')return;
  if(e.target===phone||e.target===email)markContactError();
  else if(e.target.hasAttribute('aria-invalid'))checkText(e.target);
  remember(true);
 });
 category.onchange=()=>{categoryTouched=true;remember(true)};
 details.addEventListener('toggle',()=>remember());
 consent.addEventListener('change',()=>{consentFor=consent.checked?selectionStamp():'';remember(true)});
 restore();
 const item=key=>{
  const whole=key.startsWith('p');
  const a=rows?.find(x=>whole?x.project?.position===0&&'p'+x.project.slug===key:'f'+x.id===key);
  if(!a)return null;
  const demo=a.project?.slug?.startsWith('demo-v2-');
  const kind=a.project?(demo?'DEMO · ':'')+(whole?'Cała realizacja':'Zdjęcie '+(a.project.position+1)):'';
  return {key,id:a.id,category:a.category,whole,title:a.project?.title||a.alt||'Zdjęcie',kind,photo:a.src,project:a.project?.slug};
 };
 const active=()=>[...draft.keys()].map(item).filter(Boolean).map(c=>({...c,...draft.get(c.key)}));
 function syncCategory(){
  if(!categoryTouched){
   const source=fixedCategory||active()[0]?.category;
   const mapped=source==='sypialnia'?'szafa':source;
   category.value=categories.has(mapped)?mapped:'';
  }
  updateHints();
 }
 function updateURL(){
  const u=new URL(location.href);
  if(draft.size)u.searchParams.set('wybor',[...draft.keys()].join(','));
  else u.searchParams.delete('wybor');
  history.replaceState(history.state,'',u.pathname+u.search+u.hash);
 }
 function text(tag,str){const el=document.createElement(tag);el.textContent=str;return el}
 function iconButton(kind,label){
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.title=label;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',{
   edit:'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z',
   trash:'M3 6h18M8 6V3h8v3M5 6l1 14h12l1-14M10 10v6m4-6v6',
   save:'m5 12 4 4L19 6',
   cancel:'m6 6 12 12M18 6 6 18'
  }[kind]);
  svg.append(path);b.append(svg);return b;
 }
 function render(){
  const picked=active();
  box.replaceChildren();box.hidden=!picked.length&&!missing;
  if(missing){const note=text('p',missing);note.setAttribute('role','status');box.append(note);}
  if(picked.length){
   box.append(text('p','Dołączone do zapytania'));
   const list=document.createElement('ul');
   for(const c of picked){
    const label=c.title+(c.kind?' · '+c.kind:'');
    const row=document.createElement('li'),remove=iconButton('trash','Usuń: '+label);
    remove.onclick=()=>{
     album.detach(c.key);
     const next=box.querySelector('button')||form.elements.message;next.focus({preventScroll:true});
    };
    const head=text('div','');head.className='inquiry-inspiration-head';
    const tools=text('div','');tools.className='inquiry-inspiration-actions';
    const edit=iconButton('edit','Edytuj notatkę: '+label);
    const editor=document.createElement('div');editor.className='inquiry-inspiration-editor';editor.hidden=true;
    editor.id='inquiry-note-'+c.key;
    edit.setAttribute('aria-controls',editor.id);edit.setAttribute('aria-expanded','false');
    edit.dataset.editInspiration=c.key;
    const title=document.createElement('div');title.append(text('span',c.title));
    if(c.kind)title.append(text('small',c.kind));
    tools.append(edit,remove);head.append(title,tools);
    const noteLabel=text('label','Notatka do zapytania');
    const note=document.createElement('textarea');note.rows=2;note.maxLength=300;note.value=c.requestNote||'';
    noteLabel.append(note);
    const preview=document.createElement('img');preview.className='inquiry-inspiration-preview';
    preview.alt='';preview.width=96;preview.height=64;preview.decoding='async';
    const previewLink=document.createElement('a');previewLink.className='inquiry-inspiration-link';
    previewLink.href=c.whole?'/realizacje/'+encodeURIComponent(c.project):'/galeria.html?foto='+encodeURIComponent(c.id);
    previewLink.target='_blank';previewLink.rel='noopener noreferrer';previewLink.hidden=!c.photo;
    const linkLabel=(c.whole?'Otwórz projekt: ':'Otwórz zdjęcie: ')+label+' (nowa karta)';
    previewLink.setAttribute('aria-label',linkLabel);previewLink.title=linkLabel;
    previewLink.append(preview);
    preview.onerror=()=>{previewLink.hidden=true};
    const toggle=open=>{
     editor.hidden=!open;edit.setAttribute('aria-expanded',String(open));
     if(open){
      if(c.photo&&!preview.hasAttribute('src'))preview.src=c.photo+'?size=small';
      note.focus({preventScroll:true});editor.scrollIntoView({block:'nearest'});
     }
    };
    edit.onclick=()=>toggle(editor.hidden);
    const save=iconButton('save','Zapisz notatkę');
    save.onclick=()=>{
     album.editDraft(c.key,{like:c.like,requestNote:note.value.trim()});
     box.querySelector('[data-edit-inspiration="'+c.key+'"]')?.focus({preventScroll:true});
    };
    const cancel=iconButton('cancel','Anuluj edycję');
    cancel.onclick=()=>{note.value=c.requestNote||'';toggle(false);edit.focus({preventScroll:true})};
    editor.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();cancel.click()}};
    const fields=text('div','');fields.className='inquiry-inspiration-fields';
    const editActions=text('div','');editActions.className='inquiry-inspiration-actions inquiry-inspiration-edit-actions';
    editActions.append(save,cancel);fields.append(noteLabel,editActions);
    editor.append(previewLink,fields);
    row.append(head);
    if(c.requestNote)row.append(text('p','Notatka: '+c.requestNote));
    row.append(editor);list.append(row);
   }
   box.append(list);
   if(picked.some(x=>x.like)){consent.checked=consentFor===selectionStamp();box.append(consentLabel)}
   else consent.checked=false;
  }else if(rows||!draft.size)consent.checked=false;
  if(rows&&[...draft.keys()].some(key=>!item(key))){
   const remove=text('button','Usuń niedostępne inspiracje');remove.type='button';
   remove.onclick=()=>{for(const key of [...draft.keys()])if(!item(key))album.detach(key)};
   box.append(remove);
  }
  const available=album.availableIds().map(item).filter(Boolean);
  favorites.hidden=!available.length;favorites.replaceChildren();
  if(available.length){
   favorites.append(text('p','Dodaj z zapisanych inspiracji'));
   for(const c of available){
    const label=document.createElement('label'),check=document.createElement('input');
    label.className='inquiry-choice';check.type='checkbox';check.disabled=draft.size>=30;
    check.onchange=()=>{if(check.checked){album.attach([c.key]);box.querySelector('button')?.focus({preventScroll:true})}};
    label.append(check,text('span',c.title+(c.kind?' · '+c.kind:'')));favorites.append(label);
   }
   if(draft.size>=30)favorites.append(text('p','Do zapytania można dołączyć do 30 inspiracji.'));
  }
 }
 function checking(on){
  if(on)btn.dataset.checking='true';else delete btn.dataset.checking;
  if(!btn.dataset.sending)btn.disabled=on;
 }
 function refresh(){
  if(rows){
   missing=[...draft.keys()].some(key=>!item(key))?'Niektóre dołączone inspiracje nie są już dostępne. Nie zostaną wysłane.':'';
   syncCategory();render();return;
  }
  if(draft.size){missing='Sprawdzam dołączone inspiracje…';checking(true);render()}
  else{missing='';syncCategory();render()}
  if(pending||(!draft.size&&!album.availableIds().length))return;
  pending=true;
  album.loadRows().then(data=>{rows=data;refresh()}).catch(()=>{
   missing=draft.size?'Nie udało się wczytać inspiracji. Spróbuj ponownie lub odłącz je od zapytania.':'';
   render();
   if(draft.size){
    const retry=text('button','Spróbuj ponownie'),remove=text('button','Odłącz inspiracje');
    retry.type=remove.type='button';
    retry.onclick=refresh;
    remove.onclick=()=>{album.clearDraft();message.focus()};
    box.append(retry,remove);
   }
  }).finally(()=>{pending=false;checking(false)});
 }
 window.addEventListener('viki-inquiry-inspirations',()=>{
  if(consentFor!==selectionStamp()){consentFor='';consent.checked=false}
  updateURL();refresh();remember(true);
 });
 window.addEventListener('viki-saved',refresh);
 window.addEventListener('storage',e=>{if(e.key==='viki.inspirations.1')refresh()});
 window.addEventListener('pagehide',()=>remember());
 window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  album.restoreDraft();updateURL();refresh();
 });
 if(draft.size||params.has('wybor'))updateURL();
 refresh();
 return {
  validate,
  complete(sent){
   if(requestId!==sent)return false;
   ++photoRevision;setPhotoUnsaved(false);selectedPhotos=[];
   try{sessionStorage.removeItem(draftKey);sessionStorage.removeItem(photoKey)}catch{}
   form.reset();details.open=false;consent.checked=false;consentFor='';categoryTouched=false;fixedCategory='';missing='';
   photoStatus.textContent=attachmentWarning='';markContactError();preview();
   const u=new URL(location.href);u.searchParams.delete('zabudowa');u.searchParams.delete('wybor');
   if(u.hash==='#zaplanuj')u.hash='#contact';
   history.replaceState(history.state,'',u.pathname+u.search+u.hash);
   album.clearDraft();
   return true;
  },
  prepare(payload){
   remember();
   const picked=active();
   payload.set('phone',phone.value.trim());payload.set('email',email.value.trim());
   payload.set('requestId',requestId);
   payload.set('kind',picked.length||photos.files.length||projectFields.some(k=>String(payload.get(k)||'').trim())?'project':'general');
   if(picked.length)payload.set('inspirations',JSON.stringify(picked.map(({id,whole,like,requestNote})=>({id,whole,like:consent.checked?like:'',requestNote:requestNote||''}))));
  }
 };
}
