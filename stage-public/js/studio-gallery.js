(()=>{
 const layout=document.currentScript.dataset.layout;
 const category=document.currentScript.dataset.category;
 const meeting=document.currentScript.dataset.meeting==='true';
 const params=new URLSearchParams(location.hash.slice(1));
 const picks=new Set();
 const grid=document.querySelector(category?'#gallery-grid':'#gallery-all');
 const status=document.querySelector('#gallery-state');
 const catalog=!meeting&&(!!grid?.closest('.gr-album')||!!category);
 const byProject=new Map();
 const isDemo=a=>!!a.project?.slug?.startsWith('demo-v2-');
 const isInspiration=a=>!a.project&&/^zdjęcie przykładowe:/i.test(a.alt);
 const photoTitle=a=>a.project?.title||(isInspiration(a)?a.alt.replace(/^zdjęcie przykładowe:\s*/i,''):a.alt);
 const names={kuchnia:'Kuchnie',sypialnia:'Szafy i garderoby',salon:'Salon',lazienka:'Łazienki',inne:'Inne zabudowy'};
 const readCategory=()=>{const key=new URLSearchParams(location.search).get('kategoria');return category||(Object.hasOwn(names,key)?key:'')};
 const readSearch=()=> (new URLSearchParams(location.search).get('szukaj')||'').slice(0,100);
 const galleryParams=(key,search)=>new URLSearchParams({...key&&{kategoria:key},...search&&{szukaj:search}});
 const projectHref=slug=>{
  const query=galleryParams(readCategory(),readSearch());
  return '/realizacje/'+encodeURIComponent(slug)+(query.size?'?'+query:'');
 };
 function updateInquiryLinks(){
  const key=readCategory();
  document.querySelectorAll('.studio-header a,.vm-nav a,#vm-dialog a,.studio-footer a').forEach(link=>{
   const url=new URL(link.href,location.href);
   if(url.origin!==location.origin||url.pathname!=='/index.html'||!['#contact','#zaplanuj'].includes(url.hash))return;
   if(key)url.searchParams.set('zabudowa',key);else url.searchParams.delete('zabudowa');
   link.href=url.pathname+url.search+url.hash;
  });
 }
 if(!meeting)updateInquiryLinks();
 const labels={town:'Miejscowość',year:'Rok',colors:'Kolory',style:'Styl',layout:'Układ',materials:'Materiały',accessories:'Akcesoria',fronts:'Fronty',top:'Blat',tags:'Tagi'};
 const normal=s=>s.toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const stems=['kuch','szaf','garderob','jasn','ciem','drew','bezow','czarn','polwysp','wysp','uchwyt','skos','przedpok','bial','zabudow','mal','dodatk','lazien','matow'];
 function terms(s){
  const words=normal(s).replace(/bez\s+uchwyt\w*|bezuchwyt\w*/g,'bezuchwyt').replace(/\bdab\b|debow\w*/g,'drew dab').split(/[^a-z0-9]+/);
  return [...new Set(words.filter(w=>w.length>1&&!['na','do','pod','we','ze'].includes(w)).map(w=>stems.find(t=>w.startsWith(t))||w))];
 }
 const keywords=a=>terms([names[a.category],a.alt,...(byProject.get(a.project?.id)||[]).map(x=>x.alt),a.project?.title,a.project?.summary,a.project?.description,...Object.keys(labels).map(k=>a.project?.[k])].join(' '));
 const index=new WeakMap();
 function score(a,query){
  if(!index.has(a))index.set(a,keywords(a));
  const keys=index.get(a);
  return query.reduce((n,t)=>n+(keys.includes(t)?3:keys.some(k=>k.startsWith(t))?1:0),0);
 }
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
 const action=(title,fn)=>{const b=make('button',title);b.type='button';b.onclick=fn;return b};
 const image=(a,small=false)=>{const im=make('img');im.alt=a.alt;im.loading='lazy';im.decoding='async';im.src=small?a.src+'?size=small':a.src;return im};
 const album=window.vikiInspirations;
 const saved=meeting?{}:album.saved;
 const {notes,share}=album||{};
 let rows=[],items=[],pos=0,from,scroll;
 const idOf=a=>'f'+a.id,projectOf=a=>'p'+a.project.slug;
 const url=a=>'/galeria.html?'+new URLSearchParams({...a.project&&{realizacja:a.project.slug},foto:a.id});
 const ask=ids=>'/index.html?wybor='+ids.join(',')+'#contact';
 const bar=make('div',null,'v-actions');
 const dlg=make('dialog',null,'studio-lightbox');
 dlg.setAttribute('aria-label','Przeglądanie zdjęć');
 const workNotice=make('p',null,'work-notice');workNotice.setAttribute('role','status');
 const feedback=make('p',null,'work-notice');feedback.setAttribute('role','status');
 const openSaved=action('',()=>album.open());
 openSaved.setAttribute('aria-haspopup','dialog');
 openSaved.disabled=true;
 bar.classList.add('gallery-tools');bar.hidden=true;
 if(!meeting){
  bar.append(openSaved);
  const nav=document.querySelector('.studio-filters');
  nav?nav.after(bar):grid.before(bar);
  grid.before(workNotice);
 }
 document.body.append(dlg);
 if(!meeting){window.addEventListener('viki-saved',count);window.addEventListener('storage',count);window.addEventListener('viki-inquiry-inspirations',count)}
 let searchToggle;
 function count(){
  const n=album?.availableIds().length||0;
  openSaved.textContent=n?'Moje inspiracje ('+n+')':'Moje inspiracje';
  openSaved.hidden=!Object.keys(saved).length;
  bar.hidden=openSaved.hidden&&!searchToggle;
 }
 function heart(id,label,title=''){
  return album.saveButton(id,{label,title,feedback:label?feedback:workNotice,
   onChange:()=>{if(dlg.open)preference()}});
 }
 dlg.innerHTML='<div class="studio-lightbox-controls"><button data-prev aria-label="Poprzednie zdjęcie">←</button><button data-next aria-label="Następne zdjęcie">→</button><button data-close>Zamknij</button></div><div class="v-frame"><img alt=""></div><div role="status"></div><div class="v-caption" aria-live="polite"></div><div class="v-primary v-actions"></div><div class="v-photo-options"><div class="v-more-controls"><button data-zoom>Powiększ</button><button data-full>Pełny ekran</button></div><div class="v-strip"></div><div class="v-extra v-actions"></div><div class="v-like"></div><div class="v-more"></div></div>';
 const q=s=>dlg.querySelector(s),frame=q('.v-frame'),im=q('img'),state=q('[role=status]');
 function preference(){
  const id=idOf(items[pos]);
  q('.v-like').replaceChildren(...(saved[id]?[notes(id)]:[]));
 }
 function zoom(on){if(display)return;frame.classList.toggle('zoom',on);q('[data-zoom]').textContent=on?'Pomniejsz':'Powiększ'}
 const display=!meeting&&window.vikiFrame?.(dlg);
 let stripItems;
 function show(){
  const a=items[pos],p=a.project;
  feedback.textContent='';
  if(!meeting)window.vikiEvent('Zdjęcie',a.id);
  zoom(false);state.textContent='Ładowanie zdjęcia…';
  if(window.vikiLoadPhoto)window.vikiLoadPhoto(frame,a.src,a.alt,p?.points?.filter(x=>x.photo===a.id),state,show);
  else{
  im.onload=()=>state.textContent='';
  im.onerror=()=>state.replaceChildren(action('Nie udało się wczytać. Spróbuj ponownie',show));
  im.alt=a.alt;im.src=a.src;
  }
  q('.v-caption').textContent=(isDemo(a)?'DEMO · ':isInspiration(a)?'Inspiracja aranżacyjna · ':'')+photoTitle(a)+' · '+(pos+1)+' z '+items.length;
  q('[data-prev]').disabled=q('[data-next]').disabled=items.length<2;
  const strip=q('.v-strip');
  if(stripItems!==items){
   stripItems=items;
   strip.replaceChildren();
   if(items.length>1)items.forEach((photo,i)=>{
    const b=action('',()=>go(i));
    b.append(image(photo,true));b.setAttribute('aria-label','Zdjęcie '+(i+1));strip.append(b);
   });
  }
  strip.querySelector('[aria-current=true]')?.removeAttribute('aria-current');
  strip.children[pos]?.setAttribute('aria-current','true');
  const actions=q('.v-primary'),more=q('.v-more'),extra=q('.v-extra'),contact=make('a','Zapytaj o podobne meble');
  const focused=actions.contains(document.activeElement)?document.activeElement.tagName:null;
  actions.replaceChildren();extra.replaceChildren();more.replaceChildren();
  if(!meeting){
   contact.href=ask([idOf(a)]);
   actions.append(heart(idOf(a),'Zapisz zdjęcie'),contact,feedback);
   if(p)extra.append(heart(projectOf(a),'Zapisz całą realizację'));
   extra.append(action('Udostępnij',()=>share(url(a))));
   preference();
  }
  if(p){
   const points=p.points?.filter(x=>x.photo===a.id)||[];
   if(points.length&&!window.vikiLoadPhoto){
    const detail=make('details'),canvas=make('div',null,'v-points'),note=make('p',null,'v-point-note');
    const hint=make('p','Wskaż numer lub go dotknij, aby zobaczyć opis.','v-point-hint');
    note.hidden=true;note.setAttribute('aria-live','polite');
    detail.append(make('summary','Detale na zdjęciu ('+points.length+')'),hint,canvas);
    canvas.append(image(a),note);
    let pinned=-1,hovered=-1,focused=-1;
    const pins=[];
    function displayPoint(){
     const active=hovered>=0?hovered:focused>=0?focused:pinned;
     note.hidden=active<0;
     if(active>=0){note.textContent=points[active].label;note.classList.toggle('at-top',points[active].y>=65)}
     else note.textContent='';
     pins.forEach((pin,i)=>{pin.setAttribute('aria-pressed',String(i===pinned));pin.classList.toggle('active',i===active)});
    }
    function clearPoint(){
     pinned=hovered=focused=-1;displayPoint();
    }
    points.forEach(({x,y,label},i)=>{
     const b=action(String(i+1),()=>{
      const toggle=pinned===i;
      pinned=toggle?-1:i;hovered=focused=-1;displayPoint();
     });
     b.style.setProperty('--pin-x',x+'%');b.style.setProperty('--pin-y',y+'%');
     b.setAttribute('aria-label','Detal '+(i+1)+': '+label);b.setAttribute('aria-pressed','false');
     b.onpointerenter=e=>{if(e.pointerType==='mouse'){hovered=i;displayPoint()}};
     b.onfocus=()=>{if(b.matches(':focus-visible')){focused=i;displayPoint()}};
     b.onblur=()=>{if(focused===i){focused=-1;displayPoint()}};
     pins.push(b);canvas.append(b);
    });
    // Allow the pointer to cross the photo on its way from the pin to the description.
    canvas.onpointerleave=e=>{if(e.pointerType==='mouse'&&hovered>=0){hovered=-1;displayPoint()}};
    canvas.firstChild.onclick=clearPoint;
    detail.ontoggle=()=>{if(!detail.open)clearPoint()};
    detail.onkeydown=e=>{
     if(e.key==='Escape'&&!note.hidden){e.preventDefault();e.stopPropagation();clearPoint()}
    };
    more.append(detail);
   }
   if(p.compare){
    const left=items.find(a=>a.id===p.compare.left),right=items.find(a=>a.id===p.compare.right);
    if(left&&right){
     const compare=make('details'),pair=make('div',null,'v-compare'),slider=make('input'),before=image(left);
     slider.type='range';slider.setAttribute('aria-label','Odsłoń lewe zdjęcie');
     slider.oninput=()=>before.style.clipPath='inset(0 '+(100-slider.value)+'% 0 0)';slider.oninput();
     pair.append(image(right),before);
     compare.append(make('summary',p.compare.label),pair,slider);more.append(compare);
    }
   }
   const d=make('details');d.append(make('summary','Szczegóły realizacji'));
   for(const v of [p.summary,p.description])if(v)d.append(make('p',v));
   for(const [k,l] of Object.entries(labels))if(p[k])d.append(make('p',l+': '+p[k]));
   if(d.childElementCount>1)more.append(d);
   const other=rows.filter(x=>x.category===a.category&&x.project?.position===0&&x.project.id!==p.id&&isDemo(x)===isDemo(a));
   const match=terms([p.colors,p.materials,p.tags,p.layout,p.style].join(' '));
   other.sort((x,y)=>score(y,match)-score(x,match));
   if(!display){const page=make('a','Strona realizacji');page.href=projectHref(p.slug);more.append(page)}
   for(const x of other.slice(0,3)){const link=make('a',(isDemo(x)?'DEMO · ':'Zobacz też · ')+x.project.title);link.href=url(x);more.append(link)}
  }
  if(meeting){
   more.replaceChildren();q('.v-like').replaceChildren();q('.v-photo-options').hidden=true;
   const toggle=action(picks.has(a.id)?'Usuń z wyboru':'Wybierz inspirację',()=>{
    if(picks.has(a.id))picks.delete(a.id);else picks.add(a.id);show();
   });
   actions.replaceChildren(toggle,make('span','Wybrano: '+picks.size));
   q('[data-close]').textContent='Zakończ';
  }
  if(!dlg.open){dlg.showModal();q('[data-close]').focus()}
  if(display)display(pos,items.length,photoTitle(a),isDemo(a)?'Projekt DEMO':isInspiration(a)?'Inspiracja aranżacyjna':names[a.category],p?projectHref(p.slug):null);
  if(!display)strip.scrollLeft=(strip.children[pos]?.offsetLeft||0)-strip.clientWidth/2+30;
  if(focused)actions.querySelector(focused)?.focus({preventScroll:true});
  dlg.scrollTop=0;
 }
 function update(push=false){
  if(meeting)return;
  const link=new URL(location.href),target=new URL(url(items[pos]),location.origin);
  for(const key of ['realizacja','foto']){if(target.searchParams.has(key))link.searchParams.set(key,target.searchParams.get(key));else link.searchParams.delete(key)}
  history[push?'pushState':'replaceState']({...history.state,viewer:push||history.state?.viewer},'',link);
 }
 function go(i){pos=(i+items.length)%items.length;update();show()}
 function open(a,b,push){
  scroll=scrollY;from=b;
  items=a.project?byProject.get(a.project.id):rows.filter(x=>!x.project&&x.category===a.category&&isInspiration(x)===isInspiration(a));
  pos=items.indexOf(a);if(push)update(true);show();
 }
 function restore(){
  const params=new URLSearchParams(location.search);
  const a=rows.find(x=>params.has('foto')?String(x.id)===params.get('foto')&&(!params.has('realizacja')||x.project?.slug===params.get('realizacja')):x.project?.slug===params.get('realizacja')&&x.project?.position===0);
  if(a)open(a,null,false);
  else if(dlg.open)dlg.close();
  else if(params.has('foto')||params.has('realizacja')){status.hidden=false;status.textContent='Ten materiał jest już niedostępny.'}
 }
 function leave(){
  if(meeting){dlg.close();status.textContent='Wybór pozostaje na tym urządzeniu.';return}
  if(history.state?.viewer)history.back();
  else{const page=new URL(location.href);page.searchParams.delete('foto');page.searchParams.delete('realizacja');history.replaceState(null,'',page);dlg.close()}
 }
 dlg.oncancel=e=>{e.preventDefault();leave()};
 dlg.onclose=()=>{
  if(dlg.open)return;
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  dlg.classList.remove('expanded');full.textContent='Pełny ekran';
  // The queued close event can run after native focus restoration and the next Tab.
  if(document.activeElement===document.body)from?.focus({preventScroll:true});
  if(document.activeElement===from||document.activeElement===document.body)scrollTo(0,scroll);
 };
 q('[data-close]').onclick=leave;
 q('[data-prev]').onclick=()=>go(pos-1);q('[data-next]').onclick=()=>go(pos+1);
 if(!display)q('[data-zoom]').onclick=()=>zoom(!frame.classList.contains('zoom'));
 const full=q('[data-full]');
 full.onclick=async()=>{
  const expanded=dlg.classList.toggle('expanded');
  full.textContent=expanded?'Zmniejsz':'Pełny ekran';
  try{
   if(expanded&&document.fullscreenEnabled&&!document.fullscreenElement)await document.documentElement.requestFullscreen();
   else if(!expanded&&document.fullscreenElement)await document.exitFullscreen();
  }catch{ /* W przeglądarkach bez pełnego ekranu pozostaje powiększony dialog. */ }
 };
 dlg.onkeydown=e=>{if(!e.target.matches('textarea,select,input')&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();go(pos+(e.key==='ArrowLeft'?-1:1))}};
 let start;
 frame.ontouchstart=e=>start=e.touches.length===1?e.touches[0]:null;
 frame.ontouchend=e=>{
  if(!start||frame.classList.contains('zoom'))return;
  const t=e.changedTouches[0],dx=t.clientX-start.clientX;
  if(Math.abs(dx)>Math.max(48,Math.abs(t.clientY-start.clientY)*1.5))go(pos+(dx<0?1:-1));
 };
 function tile(a,indexInGroup){
  const fig=make('figure'),pic=image(a);
  const title=photoTitle(a),p=a.project,demo=isDemo(a),idea=isInspiration(a);
  pic.width=640;pic.height=450;
  if(!catalog&&(!layout||layout==='3'))pic.srcset=a.src+'?size=small 1x, '+a.src+' 2x';
  if(!catalog){
   if(p){
    const link=make('a',null,'gallery-project-link');
    link.href=projectHref(p.slug);
    pic.alt='';link.append(pic,make('span',p.title,'gallery-project-title'));
    fig.append(link);
   }else{
    const b=action('',()=>open(a,b,true));b.setAttribute('aria-label','Powiększ: '+a.alt);b.append(pic);fig.append(b);
    if(idea)fig.append(make('figcaption','Inspiracja · '+title));
   }
   if(demo)fig.append(make('span','DEMO','work-demo'));
   fig.append(heart(p?projectOf(a):idOf(a),'',title));
   return fig;
  }
  const main=!!p&&!demo&&indexInGroup%3===0;
  fig.className='work-tile'+(main?' work-feature':'')+(idea?' work-idea':'');
  if(main&&!indexInGroup){pic.loading='eager';pic.fetchPriority='high'}
  pic.sizes=(main?'(min-width:761px) 57vw, ':'(min-width:761px) 44vw, ')+'90vw';
  pic.srcset=a.src+'?size=small 480w, '+a.src+' 1600w';
  pic.alt='';
  const media=make('div',null,'work-media'),preview=action('',()=>open(a,preview,true));
  preview.setAttribute('aria-label','Powiększ: '+(p?title:a.alt));
  preview.setAttribute('aria-haspopup','dialog');preview.className='work-open';
  const zoom=make('span',null,'work-zoom');
  zoom.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg>';
  preview.append(pic,zoom);
  media.append(preview,heart(p?projectOf(a):idOf(a),'',title));
  if(demo||idea)media.append(make('span',demo?'DEMO':'Inspiracja',demo?'work-demo':'idea-tag'));
  const info=make('figcaption',null,'work-copy');
  const shots=p?byProject.get(p.id):null;
  const n=shots?.length;
  info.append(make('span',names[a.category]+(p?' · '+album.photoCount(n):''),'work-meta'));
  if(p){
   const link=make('a',null,'gallery-project-link');
   link.href=projectHref(p.slug);
   link.append(make('span',title,'gallery-project-title'));
   if(main&&p.summary)link.append(make('span',p.summary,'work-summary'));
   const more=make('span','Zobacz projekt','work-link'),arrow=make('span','↗');
   arrow.setAttribute('aria-hidden','true');more.append(arrow);
   link.append(more);info.append(link);
   if(main&&n>1){
    const strip=make('div',null,'work-shots');
    for(const [i,shot] of shots.slice(1,4).entries()){
     const thumb=action('',()=>open(shot,thumb,true)),imageNode=image(shot,true);
     thumb.setAttribute('aria-label','Powiększ zdjęcie '+(i+2)+' · '+(shot.alt||title));
     thumb.setAttribute('aria-haspopup','dialog');imageNode.alt='';thumb.append(imageNode);
     if(i===2&&n>4)thumb.append(make('span','+'+(n-4)));
     strip.append(thumb);
    }
    info.append(strip);
   }
  }else info.append(make('span',title||names[a.category],'gallery-project-title'));
  fig.append(media,info);
  return fig;
 }
 function group(where,list){
  const covers=list.filter(a=>!a.project||a.project.position===0);
  if(!covers.length)return;
  const wrap=make('div',null,'studio-photos'),more=action('',()=>append(true));
  const controls=make('div',null,'v-actions'),progress=make('span');
  progress.setAttribute('role','status');
  const batch=12;
  let shown=0;
  function append(focus){
   const next=covers.slice(shown,shown+batch).map((a,i)=>tile(a,shown+i));
   wrap.append(...next);
   if(layout==='2')requestAnimationFrame(()=>wrap.onscroll?.());
   shown+=next.length;
   progress.textContent='Wyświetlono '+shown+' z '+covers.length;
   if(shown===covers.length)more.remove();
   more.textContent='Pokaż więcej';
   if(focus)(next[0]?.querySelector('.gallery-project-link')||next[0]?.querySelector('button'))?.focus();
  }
  if(layout==='2'&&covers.length>1){
   const rail=make('div',null,'gr-rail'),counter=make('span');
   const step=()=>wrap.children[1].offsetLeft-wrap.children[0].offsetLeft;
   const move=d=>wrap.scrollBy({left:d*step(),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   const prev=action('←',()=>move(-1)),next=action('→',()=>move(1));
   prev.setAttribute('aria-label','Poprzedni kadr');next.setAttribute('aria-label','Następny kadr');
   function sync(){
    if(!wrap.children[1]||!step())return;
    const end=wrap.scrollLeft+wrap.clientWidth>=wrap.scrollWidth-2;
    prev.disabled=wrap.scrollLeft<2;next.disabled=end;
    counter.textContent=(end?wrap.children.length:1+Math.round(wrap.scrollLeft/step()))+' / '+covers.length;
   }
   wrap.onscroll=sync;
   new ResizeObserver(sync).observe(wrap);
   rail.append(counter,prev,next);where.append(rail);
  }
  where.append(wrap);
  if(covers.length>batch){
   const heading=where.querySelector('h2')?.textContent||names[category]||'Wyniki wyszukiwania';
   more.setAttribute('aria-label','Pokaż więcej · '+heading);
   controls.append(more,progress);where.append(controls);
  }
  append(false);
 }
 (async()=>{
  count();
  try{
   if(meeting){const r=await fetch('/api/gallery');if(!r.ok)throw Error();rows=await r.json()}
   else rows=await album.loadRows();
   openSaved.disabled=false;
   if(meeting){
    const slugs=(params.get('projekty')||'').split(',').slice(0,20);
    const channel=params.get('sesja');
    items=slugs.flatMap(slug=>rows.filter(a=>a.project&&a.project.slug===slug).sort((a,b)=>a.project.position-b.project.position));
    if(!items.length||!/^[a-f0-9-]{36}$/.test(channel)){
     status.textContent='Pokaz jest niedostępny. Otwórz nowy pokaz z panelu pracowni lub zobacz publiczną galerię.';
     const link=make('a','Zobacz realizacje','cta');link.href='/galeria.html';grid.append(link);return;
    }
    const bus=new BroadcastChannel(channel);
    const finish=action('Przekaż wybór do panelu',()=>{
     bus.postMessage([...picks]);status.textContent='Czekam na potwierdzenie z panelu…';
    });
    bus.onmessage=e=>{if(e.data==='ok'){status.textContent='Wybór przekazano. Możesz zamknąć pokaz.';grid.replaceChildren();bus.close()}};
    status.textContent='Zestaw na spotkanie';
    const start=action('Pokaż zdjęcia',()=>{
     dlg.classList.add('expanded');full.textContent='Zmniejsz';show();
     if(document.fullscreenEnabled&&!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>{});
    });
    start.className=finish.className='cta';
    grid.append(start,finish);return;
   }
   for(const a of rows)if(a.project){
    const id=a.project.id;
    if(!byProject.has(id))byProject.set(id,[]);
    byProject.get(id).push(a);
   }
   for(const photos of byProject.values())photos.sort((a,b)=>a.project.position-b.project.position);
   window.vikiEvent('Galeria');
   const nav=document.querySelector('.studio-filters'),filters=nav?[...nav.querySelectorAll('a')]:[];
   const keys=['',...Object.keys(names)];
   const galleryPage=!category;
   const galleryUrl=(key,value)=>{
    const query=galleryParams(key,value);
    return (layout?location.pathname:'/galeria.html')+(query.size?'?'+query:'');
   };
   let active=readCategory();
   const note=make('p',null,'gallery-results-status');note.setAttribute('role','status');
   const search=make('input'),label=make('label','Szukaj w galerii', 'gallery-search');
   label.id='gallery-search';label.hidden=true;label.append(search);search.type='search';search.maxLength=100;search.placeholder='np. jasna kuchnia z drewnem';
   const clearSearch=action('Wyczyść wyszukiwanie',()=>{
    search.value='';
    search.focus();
    search.oninput();
   });
   clearSearch.className='secondary';clearSearch.hidden=true;
   const fallback=make('a',null,'secondary');fallback.hidden=true;
   grid.before(label,note,clearSearch,fallback);
   const jump=make('a','Inspiracje ↓','work-jump');
   jump.href='#inspiracje-aranzacyjne';jump.hidden=true;
   if(catalog){
    grid.classList.add('work-catalog');
    const tools=make('div',null,'work-search');
    label.replaceChildren(search);label.hidden=false;
    search.setAttribute('aria-label','Szukaj w galerii');search.placeholder='Szukaj, np. dąb';
    searchToggle=action('',()=>search.focus());searchToggle.setAttribute('aria-label','Szukaj');
    searchToggle.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg>';
    tools.append(searchToggle,label);bar.prepend(tools);bar.append(jump);
   }else if(rows.length>12||rows.some(x=>x.project)){
    searchToggle=action('Szukaj',()=>{label.hidden=!label.hidden;searchToggle.setAttribute('aria-expanded',String(!label.hidden));if(!label.hidden)search.focus();else{search.value='';search.oninput()}});
    searchToggle.setAttribute('aria-controls',label.id);searchToggle.setAttribute('aria-expanded','false');bar.append(searchToggle);
   }
   count();
   function render(){
    grid.replaceChildren();
    const available=rows.filter(x=>!active||x.category===active);
    const query=terms(search.value);
    const covers=available.filter(x=>!x.project||x.project.position===0);
    const matching=query.length?covers.map(x=>[x,score(x,query)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]):covers;
    const works=matching.filter(x=>!isInspiration(x)&&!isDemo(x));
    const demos=matching.filter(isDemo);
    const examples=matching.filter(isInspiration);
    workNotice.textContent='';
    jump.hidden=!examples.length||!(works.length||demos.length);
    status.hidden=true;note.textContent=query.length?(matching.length?'Wyniki: '+matching.length:'Brak wyników. Spróbuj podać kategorię lub sam kolor.'):'';
    clearSearch.hidden=!(query.length&&!matching.length);
    if(works.length)group(grid,works);
    if(demos.length){
     const section=make('section',null,'gallery-demos'),title=make('h2','Projekty demonstracyjne');
     title.id='przyklady-demo';section.setAttribute('aria-labelledby',title.id);
     section.append(title,make('p','Dane próbne do prezentacji galerii.','gallery-examples-note'));
     grid.append(section);group(section,demos);
    }
    if(examples.length){
     const section=make('section',null,'gallery-examples'),heading=make('h2','Inspiracje ');
     heading.append(make('i','aranżacyjne'));
     section.id='inspiracje-aranzacyjne';section.tabIndex=-1;
     heading.id='gallery-ideas-title';section.setAttribute('aria-labelledby',heading.id);
     section.append(heading,make('p','Pomysły na Twoje wnętrze. To nie są realizacje naszej pracowni.','gallery-examples-note'));
     grid.append(section);group(section,examples);
    }
    fallback.hidden=!!(matching.length||query.length);
    if(!fallback.hidden){
     const other=active&&rows.length;
     note.textContent=other?'W tej kategorii nie ma jeszcze zdjęć.':'Przygotowujemy zdjęcia do galerii.';
     fallback.textContent=other?'Zobacz wszystkie realizacje':'Zapytaj o meble';
     fallback.href=other?'/galeria.html':'/index.html'+(active?'?zabudowa='+encodeURIComponent(active):'')+'#contact';
    }
   }
   function refreshFilters(){
    filters.forEach((a,i)=>{
     if(keys[i]===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
     if(galleryPage)a.href=galleryUrl(keys[i],search.value);
    });
    updateInquiryLinks();
   }
   if(galleryPage)filters.forEach((a,i)=>{
    const key=keys[i];
    a.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;event.preventDefault();if(active===key)return;active=key;history.pushState(null,'',galleryUrl(key,search.value));refreshFilters();render()});
   });
   function restoreSearch(){
    search.value=readSearch();
    label.hidden=!catalog&&!search.value;
    if(!catalog)searchToggle?.setAttribute('aria-expanded',String(!label.hidden));
   }
   search.oninput=()=>{
    const link=new URL(location.href);
    if(search.value)link.searchParams.set('szukaj',search.value);else link.searchParams.delete('szukaj');
    history.replaceState(history.state,'',link);
    refreshFilters();
    render();
   };
   restoreSearch();refreshFilters();render();
   window.addEventListener('popstate',()=>{const key=readCategory();if(key!==active||search.value!==readSearch()){restoreSearch();active=key;refreshFilters();render()}restore()});restore();
   const openFromHeader=()=>{if(location.hash==='#moje-inspiracje'){album.open();history.replaceState(history.state,'',location.pathname+location.search)}};
   openFromHeader();window.addEventListener('hashchange',openFromHeader);
   if(location.hash.startsWith('#kolekcja='))album.open(location.hash.slice(10).split(',').slice(0,30));
  }catch{status.hidden=false;status.textContent='Nie udało się wczytać zdjęć.';const retry=action('Spróbuj ponownie',()=>location.reload());retry.className='secondary';status.after(retry);}
 })();
})();
