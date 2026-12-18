const navController = window.vikimebleNav || {};
const navElement = navController.navElement || document.querySelector('.nav');
const navLinks = Array.from(document.querySelectorAll('#primary-navigation a[href^="#"]'));
const navToggle = document.querySelector('.menu-toggle');

function closeNavMenu() {
  if (typeof navController.close === 'function') {
    navController.close();
    return;
  }
  if (navElement && navElement.classList.contains('open')) {
    navElement.classList.remove('open');
    if (navToggle) {
      navToggle.setAttribute('aria-expanded', 'false');
    }
  }
}

function enhanceAnchorNavigation() {
  const sections = navLinks
    .map(link => {
      const id = link.hash.replace('#', '');
      const section = document.getElementById(id);
      return section ? { link, section, id } : null;
    })
    .filter(Boolean);

  if (sections.length > 0) {
    const initialId = sections[0].id;
    navLinks.forEach(link => {
      if (link.hash === `#${initialId}`) {
        link.classList.add('is-active');
      }
    });
  }

  navLinks.forEach(link => {
    const hash = link.hash;
    if (!hash) return;
    const target = document.querySelector(hash);
    if (!target) return;
    link.addEventListener('click', event => {
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      closeNavMenu();
    });
  });

  if (!('IntersectionObserver' in window) || sections.length === 0) {
    return;
  }

  const setActiveLink = id => {
    navLinks.forEach(link => {
      if (link.hash === `#${id}`) {
        link.classList.add('is-active');
      } else {
        link.classList.remove('is-active');
      }
    });
  };

  const observer = new IntersectionObserver(entries => {
    const visible = entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
    if (visible.length) {
      setActiveLink(visible[0].target.id);
    }
  }, { threshold: 0.55 });

  sections.forEach(({ section }) => observer.observe(section));
}

enhanceAnchorNavigation();

if (typeof navController.update === 'function') {
  navController.update();
}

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

const contactForm = document.querySelector('.contact-form');
if (contactForm) {
  const status=contactForm.querySelector('.contact-feedback');
  const btn=contactForm.querySelector('button[type=submit]');
  const prepare=setupContact(contactForm,btn);
  contactForm.addEventListener('submit',async e=>{
    e.preventDefault(); if(btn.disabled)return;
    btn.disabled=true;btn.dataset.sending='true'; status.textContent='Zapisuję zgłoszenie…';
    try{
      const payload=new FormData(contactForm);prepare(payload);
      const files=[...contactForm.elements.photos.files];
      if(files.length>3){status.textContent='Wybierz maksymalnie 3 zdjęcia.';return}
      payload.delete('photos');
      for(const [i,file] of files.entries()){
        if(!/\.(jpe?g|png|webp)$/i.test(file.name)||file.size>15000000){status.textContent='Wybierz JPG, PNG lub WebP, po maks. 15 MB przed zmniejszeniem.';return}
        status.textContent='Przygotowuję zdjęcie '+(i+1)+' z '+files.length+'…';
        const url=URL.createObjectURL(file);
        try{
          const img=new Image();img.src=url;await img.decode();
          const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{alpha:false});
          let scale=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight)), blob;
          for(let attempt=0;attempt<5;attempt++){
            canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
            ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
            blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.80-attempt*.05));if(blob&&blob.size<=450000)break;
            scale*=.75;
          }
          if(!blob||blob.size>450000)throw Error('Zdjęcie jest za duże.');
          payload.append('photos',blob,'zdjecie-'+(i+1)+'.jpg');
        }finally{URL.revokeObjectURL(url);}
      }
      status.textContent='Wysyłam zapytanie…';
      const r=await fetch('/api/v2/inquiry',{method:'POST',body:payload});
      const out=await r.json();
      if(!r.ok||!out.ok){status.textContent=out.error||'Nie udało się zapisać zgłoszenia.';return}
      status.textContent='Dziękujemy. Zapytanie zostało zapisane. Wybrany kontakt: '+(payload.get('preference')==='phone'?'telefon.':'e-mail.');
      contactForm.reset();prepare(null);
    }catch{status.textContent='Brak potwierdzenia zapisu. Dane zostały w formularzu. Spróbuj wysłać ponownie.'}
    finally{delete btn.dataset.sending;btn.disabled=btn.dataset.checking==='true'}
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


async function loadTestimonials(){
 const section=document.getElementById('testimonials'),top=document.getElementById('home-reviews'),more=document.getElementById('home-reviews-more');
 if(!section||!top||!more)return;
 try{
  const res=await fetch('/api/testimonials');
  if(!res.ok)return;
  const items=await res.json();
  if(!Array.isArray(items)||!items.length)return;
  top.replaceChildren(...items.slice(0,2).map(createTestimonialCard));
  more.querySelector('.home-review-grid').replaceChildren(...items.slice(2).map(createTestimonialCard));
  more.hidden=items.length<=2;
  section.hidden=false;
 }catch{/* Nie pokazuj pustego bloku ani zastępczych opinii. */}
}
loadTestimonials();

const yearPlaceholder = document.getElementById('year');
if (yearPlaceholder) {
  yearPlaceholder.textContent = new Date().getFullYear();
}



function setupContact(form,btn){
 const {phone,email,preference,photos,category}=form.elements;
 const callback=form.querySelector('#contact-callback'),details=form.querySelector('#inquiry-details');
 let requestId=crypto.randomUUID();
 const dirty=()=>requestId=crypto.randomUUID();
 function contact(){
  const byPhone=callback.checked;
  preference.value=byPhone?'phone':'email';
  phone.required=byPhone;
  phone.parentElement.hidden=phone.disabled=!byPhone;
  email.required=!byPhone;
  email.parentElement.hidden=email.disabled=byPhone;
 }
 callback.addEventListener('change',contact);
 contact();
 form.addEventListener('input',dirty);
 const previews=form.querySelector('.v-attachments');
 let urls=[];
 function preview(){
  urls.forEach(url=>URL.revokeObjectURL(url));urls=[];previews.replaceChildren();
  [...photos.files].slice(0,4).forEach((file,i)=>{
   const row=document.createElement('div'),b=document.createElement('button');
   if(file.size<=15000000&&/^image\/(jpeg|png|webp)$/.test(file.type)){
    const im=new Image();im.src=URL.createObjectURL(file);urls.push(im.src);im.alt='Załącznik '+(i+1);row.append(im);
   }
   b.type='button';b.textContent='Usuń plik '+(i+1);
   b.onclick=()=>{
    const dt=new DataTransfer();
    [...photos.files].forEach((f,j)=>{if(j!==i)dt.items.add(f)});
    photos.files=dt.files;dirty();preview();photos.focus();
   };
   row.append(b);previews.append(row);
  });
 }
 photos.onchange=preview;
 const params=new URLSearchParams(location.search);
 const album=window.vikiInspirations,draft=album.draft;
 album.attach((params.get('wybor')||'').split(',').slice(0,30));
 const box=form.querySelector('#v-selection'),favorites=form.querySelector('#inquiry-favorites');
 const consent=document.createElement('input'),consentLabel=document.createElement('label');
 consent.type='checkbox';consent.id='share-notes';
 consentLabel.className='inquiry-choice';
 consentLabel.append(consent,' Przekaż pracowni wybrane detale inspiracji');
 const requested=params.get('zabudowa')==='sypialnia'?'szafa':params.get('zabudowa');
 const categories=new Set([...category.options].map(o=>o.value));
 let fixedCategory=categories.has(requested)?requested:'', categoryTouched=false, missing='', rows=null, pending=false;
 category.onchange=()=>{categoryTouched=true;dirty()};
 const item=key=>{
  const whole=key.startsWith('p');
  const a=rows?.find(x=>whole?x.project?.position===0&&'p'+x.project.slug===key:'f'+x.id===key);
  return a?{key,id:a.id,category:a.category,whole,title:a.project?.title||a.alt||'Zdjęcie',photo:a.src,project:a.project?.slug}:null;
 };
 const active=()=>[...draft.keys()].map(item).filter(Boolean).map(c=>({...c,...draft.get(c.key)}));
 function syncCategory(){
  if(!categoryTouched){
   const source=fixedCategory||active()[0]?.category;
   const mapped=source==='sypialnia'?'szafa':source;
   category.value=categories.has(mapped)?mapped:'';
  }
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
    const row=document.createElement('li'),remove=iconButton('trash','Usuń: '+c.title);
    remove.onclick=()=>{
     album.detach(c.key);
     const next=box.querySelector('button')||form.elements.message;next.focus({preventScroll:true});
    };
    const head=text('div','');head.className='inquiry-inspiration-head';
    const tools=text('div','');tools.className='inquiry-inspiration-actions';
    const edit=iconButton('edit','Edytuj notatkę: '+c.title);
    const editor=document.createElement('div');editor.className='inquiry-inspiration-editor';editor.hidden=true;
    editor.id='inquiry-note-'+c.key;
    edit.setAttribute('aria-controls',editor.id);edit.setAttribute('aria-expanded','false');
    edit.dataset.editInspiration=c.key;
    tools.append(edit,remove);head.append(text('span',c.title),tools);
    const noteLabel=text('label','Notatka do zapytania');
    const note=document.createElement('textarea');note.rows=2;note.maxLength=300;note.value=c.requestNote||'';
    noteLabel.append(note);
    const preview=document.createElement('img');preview.className='inquiry-inspiration-preview';
    preview.alt='';preview.width=96;preview.height=64;preview.decoding='async';
    const previewLink=document.createElement('a');previewLink.className='inquiry-inspiration-link';
    previewLink.href=c.project?'/realizacje/'+encodeURIComponent(c.project):'/galeria.html?foto='+encodeURIComponent(c.id);
    previewLink.target='_blank';previewLink.rel='noopener noreferrer';previewLink.hidden=!c.photo;
    const linkLabel=(c.project?'Otwórz projekt: ':'Otwórz zdjęcie: ')+c.title+' (nowa karta)';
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
   if(picked.some(x=>x.like))box.append(consentLabel);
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
    label.append(check,text('span',c.title));favorites.append(label);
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
   missing=draft.size?'Nie udało się sprawdzić dołączonych inspiracji. Odśwież stronę, jeśli chcesz je wysłać.':'';
   render();
  }).finally(()=>{pending=false;checking(false)});
 }
 window.addEventListener('viki-inquiry-inspirations',()=>{updateURL();dirty();refresh()});
 window.addEventListener('viki-saved',refresh);
 window.addEventListener('storage',e=>{if(e.key==='viki.inspirations.1')refresh()});
 if(draft.size||params.has('wybor'))updateURL();
 refresh();
 return payload=>{
  if(!payload){
   dirty();preview();contact();consent.checked=false;details.open=false;
   fixedCategory='';categoryTouched=false;missing='';
   const u=new URL(location.href);u.searchParams.delete('zabudowa');u.searchParams.delete('wybor');
   history.replaceState(history.state,'',u.pathname+u.search+u.hash);
   album.clearDraft();
   return;
  }
  const picked=active();
  payload.set('requestId',requestId);
  payload.set('kind',picked.length||photos.files.length||['category','town','dimensions','requested'].some(k=>String(payload.get(k)||'').trim())?'project':'general');
  if(picked.length)payload.set('inspirations',JSON.stringify(picked.map(({id,whole,like,requestNote})=>({id,whole,like:consent.checked?like:'',requestNote:requestNote||''}))));
 };
}
