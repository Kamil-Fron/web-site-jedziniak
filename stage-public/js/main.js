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
    { category: 'kuchnia', sectionId: 'kuchnia-preview', link: 'kuchnia.html' },
    { category: 'salon', sectionId: 'salon-preview', link: 'salon.html' },
    { category: 'lazienka', sectionId: 'lazienka-preview', link: 'lazienka.html' },
    { category: 'sypialnia', sectionId: 'sypialnia-preview', link: 'sypialnia.html' },
    { category: 'inne', sectionId: 'inne-preview', link: 'inne.html' }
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
  const fields=contactForm.querySelector('#viki-project-fields'), syncMode=()=>{
    const project=contactForm.elements.kind.value==='project';fields.hidden=!project;fields.disabled=!project;
    contactForm.elements.message.placeholder=project?'Opisz, jakie meble chcesz zamówić.':'W czym możemy pomóc?';
  };
  contactForm.addEventListener('change',e=>{if(e.target.name==='kind')syncMode()});syncMode();
  const prepare=setupContact(contactForm,fields,syncMode);
  contactForm.addEventListener('submit',async e=>{
    e.preventDefault(); if(btn.disabled)return;
    btn.disabled=true; status.textContent='Zapisuję zgłoszenie…';
    try{
      const payload=new FormData(contactForm);prepare(payload);
      const files=fields.disabled?[]:[...contactForm.elements.photos.files];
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
      status.textContent='Dziękujemy. Zgłoszenie zostało zapisane.';
      contactForm.reset();prepare(null);syncMode();
    }catch{status.textContent='Brak potwierdzenia zapisu. Dane zostały w formularzu. Spróbuj wysłać ponownie.'}
    finally{btn.disabled=false}
  });
}
const testimonialsState = {
  items: [],
  currentIndex: 0,
  perView: 1,
  cardWidth: 0,
  gap: 0
};

const testimonialsTrack = document.querySelector('.testimonials-track');
const testimonialsViewport = document.querySelector('.testimonials-viewport');
const prevButton = document.querySelector('.testimonials-control--prev');
const nextButton = document.querySelector('.testimonials-control--next');
const testimonialsEmpty = document.querySelector('.testimonials-empty');
let resizeTimer = null;

function determinePerView() {
  const width = window.innerWidth;
  if (width >= 1024) return 3;
  if (width >= 768) return 2;
  return 1;
}

function syncPerView() {
  const next = determinePerView();
  if (next !== testimonialsState.perView) {
    testimonialsState.perView = next;
    const maxIndex = Math.max(0, testimonialsState.items.length - next);
    testimonialsState.currentIndex = Math.min(testimonialsState.currentIndex, maxIndex);
  }
}

function syncTrackDimensions() {
  if (!testimonialsTrack || !testimonialsViewport) return;
  const styles = getComputedStyle(testimonialsTrack);
  const gapValue = parseFloat(styles.columnGap || styles.gap || '0');
  const targetColumns = Math.max(1, testimonialsState.perView);
  const visibleColumns = testimonialsState.items.length
    ? Math.min(targetColumns, testimonialsState.items.length)
    : targetColumns;
  const viewportWidth = testimonialsViewport.clientWidth;
  const baseColumns = Math.max(1, visibleColumns);
  const cardWidth = Math.max(0, (viewportWidth - gapValue * (baseColumns - 1)) / baseColumns);
  testimonialsState.cardWidth = cardWidth;
  testimonialsState.gap = gapValue;
  testimonialsTrack.querySelectorAll('.testimonial-card').forEach(card => {
    card.style.width = `${cardWidth}px`;
    card.style.maxWidth = `${cardWidth}px`;
    card.style.minWidth = `${cardWidth}px`;
  });
}

function updateCarouselControls() {
  const maxIndex = Math.max(0, testimonialsState.items.length - testimonialsState.perView);
  if (prevButton) {
    prevButton.disabled = testimonialsState.currentIndex <= 0;prevButton.hidden=maxIndex===0;
  }
  if (nextButton) {
    nextButton.disabled = testimonialsState.currentIndex >= maxIndex;nextButton.hidden=maxIndex===0;
  }
}

function updateCarouselPosition() {
  if (!testimonialsTrack) return;
  const offset = testimonialsState.currentIndex * (testimonialsState.cardWidth + testimonialsState.gap);
  testimonialsTrack.style.transform = `translateX(-${offset}px)`;
  updateCarouselControls();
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

function renderTestimonials(items) {
  if (!testimonialsTrack) return;
  testimonialsTrack.innerHTML = '';

  const validItems = Array.isArray(items) ? items : [];
  testimonialsState.items = validItems;
  testimonialsState.currentIndex = 0;

  if (document.body.classList.contains("studio")) document.getElementById("testimonials").hidden = !validItems.length;
  if (validItems.length === 0) {
    if (testimonialsEmpty) testimonialsEmpty.hidden = false;
    updateCarouselControls();
    return;
  }

  if (testimonialsEmpty) testimonialsEmpty.hidden = true;

  const fragment = document.createDocumentFragment();
  validItems.forEach(item => fragment.appendChild(createTestimonialCard(item)));
  testimonialsTrack.appendChild(fragment);

  syncPerView();
  syncTrackDimensions();
  updateCarouselPosition();
}

function handleResize() {
  syncPerView();
  syncTrackDimensions();
  updateCarouselPosition();
}

if (prevButton) {
  prevButton.addEventListener('click', () => {
    testimonialsState.currentIndex = Math.max(0, testimonialsState.currentIndex - testimonialsState.perView);
    updateCarouselPosition();
  });
}

if (nextButton) {
  nextButton.addEventListener('click', () => {
    const maxIndex = Math.max(0, testimonialsState.items.length - testimonialsState.perView);
    testimonialsState.currentIndex = Math.min(maxIndex, testimonialsState.currentIndex + testimonialsState.perView);
    updateCarouselPosition();
  });
}

window.addEventListener('resize', () => {
  if (resizeTimer) window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(handleResize, 150);
});

function injectReviewSchema(testimonials) {
  const existing = document.getElementById('reviews-schema');
  if (existing) existing.remove();
  if (!Array.isArray(testimonials) || testimonials.length === 0) return;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemReviewed: {
      '@type': 'Organization',
      name: 'Vikimeble'
    },
    itemListElement: testimonials.map((testimonial, index) => {
      const review = {
        '@type': 'Review',
        author: {
          '@type': 'Person',
          name: testimonial.author || 'Klient Vikimeble'
        },
        reviewBody: testimonial.quote || ''
      };
      if (testimonial.rating) {
        review.reviewRating = {
          '@type': 'Rating',
          ratingValue: Number(testimonial.rating),
          bestRating: 5,
          worstRating: 1
        };
      }
      return {
        '@type': 'ListItem',
        position: index + 1,
        item: review
      };
    })
  };

  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.id = 'reviews-schema';
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}

async function loadTestimonials() {
  if (!testimonialsTrack) return;
  try {
    const res = await fetch('/api/testimonials', { cache: 'no-store' });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const testimonials = await res.json();
    const section = document.getElementById("testimonials");
    if (section && section.classList.contains("studio-reviews")) section.hidden = !Array.isArray(testimonials) || !testimonials.length;
    renderTestimonials(testimonials);
    if (!document.body.classList.contains("studio")) injectReviewSchema(testimonials);
  } catch (error) {
    console.error('Nie udało się pobrać opinii', error);
    renderTestimonials([]);
  }
}

loadTestimonials();

const yearPlaceholder = document.getElementById('year');
if (yearPlaceholder) {
  yearPlaceholder.textContent = new Date().getFullYear();
}



function setupContact(form,fields,sync){
 const {phone,email,preference,photos,kind,category}=form.elements;
 let requestId=crypto.randomUUID();
 function contact(){
  phone.required=preference.value==='phone';
  email.required=!phone.required;
  phone.parentElement.firstChild.textContent=phone.required?'Telefon (wymagany)':'Telefon (opcjonalnie)';
  email.parentElement.firstChild.textContent=email.required?'Adres e-mail (wymagany)':'Adres e-mail (opcjonalnie)';
 }
 phone.addEventListener('invalid',()=>{phone.closest('details').open=true});
 preference.onchange=contact;
 form.addEventListener('input',()=>requestId=crypto.randomUUID());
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
    photos.files=dt.files;requestId=crypto.randomUUID();preview();
   };
   row.append(b);previews.append(row);
  });
 }
 photos.onchange=preview;
 const chosen=new Set((new URLSearchParams(location.search).get('wybor')||'').split(',').filter(Boolean).slice(0,30));
 const box=form.querySelector('#v-selection'),choices=[],consent=document.createElement('input');
 consent.type='checkbox';consent.id='share-notes';
 let saved={};
 try{saved=JSON.parse(localStorage.getItem('viki.inspirations.1'))||{}}catch{}
 const requested=new URLSearchParams(location.search).get('zabudowa');
 if(requested&&[...category.options].some(o=>o.value===requested))category.value=requested;
 if(chosen.size||category.value){kind.value='project';sync()}
 const ids=[...new Set([...chosen,...Object.keys(saved)])].slice(0,60);
 if(ids.length){
  box.hidden=false;box.textContent='Sprawdzam inspiracje…';
  fetch('/api/gallery').then(r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>{
   box.textContent='Inspiracje do zapytania';
   let first=true;
   for(const id of ids){
    const whole=id.startsWith('p');
    const a=rows.find(x=>whole?x.project?.position===0&&'p'+x.project.slug===id:'f'+x.id===id);
    const label=document.createElement('label');
    if(!a){label.textContent='Inspiracja niedostępna. Nie zostanie wysłana.';box.append(label);continue}
    const check=document.createElement('input'),im=new Image();
    check.type='checkbox';check.checked=chosen.has(id);
    if(check.checked&&first&&!category.value){category.value=a.category==='sypialnia'?'szafa':a.category;first=false}
    const like=saved[id]?.like||'',note=saved[id]?.note||'';
    im.src=a.src;im.alt='';im.loading='lazy';
    label.append(check,im,(whole?'Całość · ':'Zdjęcie #'+a.id+' · ')+(a.project?.title||a.alt));
    if(like||note)label.append(document.createElement('br'),[like,note].filter(Boolean).join(' · '));
    box.append(label);choices.push({check,id:a.id,whole,like,note});
   }
   if(choices.some(x=>x.like||x.note)){
    const l=document.createElement('label');l.append(consent,' Wyślij też moje notatki i preferencje do zaznaczonych inspiracji');box.append(l);
   }
  }).catch(()=>box.textContent='Nie udało się pobrać inspiracji. Odśwież stronę, aby je dołączyć.');
 }
 return payload=>{
  if(!payload){
   requestId=crypto.randomUUID();preview();contact();consent.checked=false;
   for(const c of choices)c.check.checked=false;
   if(chosen.size||requested)history.replaceState(null,'',location.pathname+'#contact');
   return;
  }
  payload.set('requestId',requestId);
  if(!fields.disabled)payload.set('inspirations',JSON.stringify(choices.filter(x=>x.check.checked).map(({id,whole,like,note})=>({id,whole,like:consent.checked?like:'',note:consent.checked?note:''}))));
 };
}
