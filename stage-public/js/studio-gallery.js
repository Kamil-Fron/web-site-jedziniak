(()=>{
 const layout=document.currentScript.dataset.layout;
 const category=document.currentScript.dataset.category;
 const meeting=document.currentScript.dataset.meeting==='true';
 const params=new URLSearchParams(location.hash.slice(1));
 const picks=new Set();
 const grid=document.querySelector(category?'#gallery-grid':'#gallery-all');
 const status=document.querySelector('#gallery-state');
 const isInspiration=a=>!a.project&&/^zdjęcie przykładowe:/i.test(a.alt);
 const photoTitle=a=>a.project?.title||(isInspiration(a)?a.alt.replace(/^zdjęcie przykładowe:\s*/i,''):a.alt);
 const names={kuchnia:'Kuchnie',sypialnia:'Szafy i garderoby',salon:'Salon',lazienka:'Łazienki',inne:'Inne zabudowy'};
 const labels={town:'Miejscowość',year:'Rok',colors:'Kolory',style:'Styl',layout:'Układ',materials:'Materiały',accessories:'Akcesoria',fronts:'Fronty',top:'Blat',tags:'Tagi'};
 const normal=s=>s.toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const stems=['kuch','szaf','garderob','jasn','ciem','drew','bezow','czarn','polwysp','wysp','uchwyt','skos','przedpok','bial','zabudow','mal','dodatk','lazien','matow'];
 function terms(s){
  const words=normal(s).replace(/bez\s+uchwyt\w*|bezuchwyt\w*/g,'bezuchwyt').replace(/\bdab\b|debow\w*/g,'drew dab').split(/[^a-z0-9]+/);
  return [...new Set(words.filter(w=>w.length>1&&!['na','do','pod','we','ze'].includes(w)).map(w=>stems.find(t=>w.startsWith(t))||w))];
 }
 const keywords=a=>terms([names[a.category],a.alt,a.project?.title,a.project?.summary,a.project?.description,...Object.keys(labels).map(k=>a.project?.[k])].join(' '));
 const index=new WeakMap();
 function score(a,query){
  if(!index.has(a))index.set(a,keywords(a));
  const keys=index.get(a);
  return query.reduce((n,t)=>n+(keys.includes(t)?3:keys.some(k=>k.startsWith(t))?1:0),0);
 }
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
 const action=(title,fn)=>{const b=make('button',title);b.type='button';b.onclick=fn;return b};
 const image=(a,small=false)=>{const im=make('img');im.alt=a.alt;im.loading='lazy';im.decoding='async';im.src=small?a.src+'?size=small':a.src;return im};
 const key='viki.inspirations.1';
 let saved={},rows=[],items=[],pos=0,from,scroll,selected=new Set();
 if(!meeting)try{const data=JSON.parse(localStorage.getItem(key));if(data&&typeof data==='object'&&!Array.isArray(data))saved=data}catch{}
 const idOf=a=>'f'+a.id,projectOf=a=>'p'+a.project.slug;
 const find=id=>rows.find(a=>idOf(a)===id||a.project?.position===0&&projectOf(a)===id);
 const url=a=>'/galeria.html?'+new URLSearchParams({...a.project&&{realizacja:a.project.slug},foto:a.id});
 const ask=ids=>'/index.html?wybor='+ids.join(',')+'#contact';
 const bar=make('div',null,'v-actions');
 const collection=make('dialog',null,'v-collection'),dlg=make('dialog',null,'studio-lightbox');
 dlg.setAttribute('aria-label','Przeglądanie zdjęć');
 collection.setAttribute('aria-label','Kolekcja inspiracji');
 const openSaved=action('',()=>showCollection());
 openSaved.disabled=true;
 const warning=make('span');warning.setAttribute('role','status');
 bar.classList.add('gallery-tools');bar.hidden=true;
 if(!meeting){bar.append(openSaved,warning);const nav=document.querySelector('.studio-filters');nav?nav.after(bar):grid.before(bar);document.body.append(collection)}document.body.append(dlg);
 let searchToggle;
 function count(){const n=Object.keys(saved).length;openSaved.textContent='Moje inspiracje ('+n+')';openSaved.hidden=!n;bar.hidden=!n&&!searchToggle&&!warning.textContent}
 function persist(){
  count();
  try{localStorage.setItem(key,JSON.stringify(saved));window.dispatchEvent(new Event('viki-saved'))}
  catch{warning.textContent='Przeglądarka nie zapisała zmian na tym urządzeniu.'}
  document.querySelectorAll('[data-save]').forEach(b=>b.setAttribute('aria-pressed',String(!!saved[b.dataset.save])));
 }
 function heart(id,label){
  const b=action('',()=>{
   if(saved[id]){delete saved[id];selected.delete(id)}
   else if(Object.keys(saved).length<30)saved[id]={note:'',like:''};
   else return alert('Możesz zachować do 30 inspiracji.');
   persist();
   if(saved[id])window.vikiEvent('Zapisanie',find(id)?.id);
   if(dlg.open)preference();
  });
  b.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 21 3.8 13C-3 5.4 7 0 12 7c5-7 15-1.6 8.2 6Z"/></svg>';
  b.append(label);b.dataset.save=id;b.setAttribute('aria-label','Zapisz lub usuń: '+(label||'zdjęcie'));
  b.setAttribute('aria-pressed',String(!!saved[id]));return b;
 }
 async function share(path){
  const link=new URL(path,location.origin).href;window.vikiEvent('Udostępnienie');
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
 function showCollection(shared){
  const top=make('div',null,'fav-top'),folio=make('div',null,'fav-grid'),bottom=make('div',null,'fav-bottom')
  const close=action('Zamknij',()=>collection.close()),title=make('h2'),counter=make('span',null,'fav-count')
  close.setAttribute('aria-label','Zamknij')
  title.append(shared?'Udostępnione ':'Moje ',make('i','inspiracje'))
  collection.replaceChildren(top,folio,bottom)
  const ids=shared||Object.keys(saved);
  top.append(title,make('span',String(ids.length).padStart(2,'0')),close)
  collection.dataset.columns=Math.min(3,Math.max(1,ids.length))
  const usable=ids.filter(find);
  const inquire=action('',()=>{const chosen=usable.filter(id=>selected.has(id));location.assign(ask(chosen.length?chosen:usable))});
  inquire.className='cta';
  const syncInquiry=()=>{
   const n=usable.filter(id=>selected.has(id)).length
   counter.textContent='Do zapytania: '+(n||usable.length)+' z '+usable.length
   inquire.textContent=n?'Zapytaj o wybrane':'Zapytaj o zapisane'
  }
  syncInquiry();if(!shared&&usable.length)bottom.append(counter,inquire);
  if(!ids.length)folio.append(make('p','Zapisz zdjęcie sercem, aby wrócić do niego później.'));
  for(const id of ids){
   const a=find(id),card=make('article');
   if(a){
    const link=make('a');link.append(make('small',(id.startsWith('p')?'Realizacja':'Zdjęcie')+' / '+String(ids.indexOf(id)+1).padStart(2,'0')),make('span',id.startsWith('p')?a.project.title:a.alt));
    link.prepend(image(a,true));link.href=id.startsWith('p')?'/realizacje/'+a.project.slug:url(a);card.append(link);
    if(shared)card.append(heart(id,'Zapisz'));
    else{
     const check=make('input'),l=make('label',' Dołącz do zapytania');
     check.type='checkbox';check.checked=selected.has(id);check.onchange=()=>{check.checked?selected.add(id):selected.delete(id);syncInquiry()};
     l.prepend(check);card.append(notes(id),l);
    }
   }else card.append(make('p','Ta inspiracja jest niedostępna.'));
   if(!shared)card.append(action('Usuń',()=>{delete saved[id];selected.delete(id);persist();showCollection()}));
   folio.append(card);
  }
  if(!shared&&ids.length){
   const extra=make('div',null,'v-collection-extra');
   if(usable.length)extra.append(action('Udostępnij bez notatek',()=>share('/galeria.html#kolekcja='+usable.join(','))));
   extra.append(action('Wyczyść',()=>{if(confirm('Usunąć wszystkie zapisane inspiracje i notatki?')){saved={};selected.clear();persist();showCollection()}}));bottom.prepend(extra);
  }
  bottom.hidden=!bottom.childElementCount;
  if(!collection.open)collection.showModal();
 }
 dlg.innerHTML='<div class="studio-lightbox-controls"><button data-prev aria-label="Poprzednie zdjęcie">←</button><button data-next aria-label="Następne zdjęcie">→</button><button data-close>Zamknij</button></div><div class="v-frame"><img alt=""></div><div role="status"></div><div class="v-caption" aria-live="polite"></div><div class="v-primary v-actions"></div><div class="v-photo-options"><div class="v-more-controls"><button data-zoom>Powiększ</button><button data-full>Pełny ekran</button></div><div class="v-strip"></div><div class="v-extra v-actions"></div><div class="v-like"></div><div class="v-more"></div></div>';
 const q=s=>dlg.querySelector(s),frame=q('.v-frame'),im=q('img'),state=q('[role=status]');
 function preference(){
  const a=items[pos],id=saved[idOf(a)]?idOf(a):a.project&&projectOf(a);
  q('.v-like').replaceChildren(...(saved[id]?[notes(id)]:[]));
 }
 function zoom(on){frame.classList.toggle('zoom',on);q('[data-zoom]').textContent=on?'Pomniejsz':'Powiększ'}
 const display=!meeting&&window.vikiFrame?.(dlg);
 let stripItems;
 function show(){
  const a=items[pos],p=a.project;
  if(!meeting)window.vikiEvent('Zdjęcie',a.id);zoom(false);state.textContent='Ładowanie zdjęcia…';
  im.onload=()=>state.textContent='';
  im.onerror=()=>state.replaceChildren(action('Nie udało się wczytać. Spróbuj ponownie',show));
  im.alt=a.alt;im.src=a.src;
  q('.v-caption').textContent=(isInspiration(a)?'Inspiracja aranżacyjna · ':'')+photoTitle(a)+' · '+(pos+1)+' z '+items.length;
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
  contact.href=ask([p?projectOf(a):idOf(a)]);actions.replaceChildren(contact,heart(idOf(a),'Zdjęcie'));
  extra.replaceChildren();if(p)extra.append(heart(projectOf(a),'Całość'));
  extra.append(action('Udostępnij',()=>share(url(a))));
  preference();more.replaceChildren();
  if(p){
   const points=p.points?.filter(x=>x.photo===a.id)||[];
   if(points.length){
    const detail=make('details'),canvas=make('div',null,'v-points'),note=make('p');
    detail.append(make('summary','Detale na zdjęciu ('+points.length+')'),canvas,note);
    canvas.append(image(a));note.setAttribute('aria-live','polite');
    points.forEach(({x,y,label},i)=>{
     const b=action(String(i+1),()=>note.textContent=label);
     b.style.left=x+'%';b.style.top=y+'%';b.setAttribute('aria-label','Detal '+(i+1)+': '+label);canvas.append(b);
    });more.append(detail);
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
   const other=rows.filter(x=>x.category===a.category&&x.project?.position===0&&x.project.id!==p.id);
   const match=terms([p.colors,p.materials,p.tags,p.layout,p.style].join(' '));
   other.sort((x,y)=>score(y,match)-score(x,match));
   const page=make('a','Strona realizacji');page.href='/realizacje/'+p.slug;more.append(page);
   for(const x of other.slice(0,3)){const link=make('a','Zobacz też · '+x.project.title);link.href=url(x);more.append(link)}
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
  if(display)display(pos,items.length,photoTitle(a),isInspiration(a)?'Inspiracja aranżacyjna':names[a.category]);
  strip.scrollLeft=(strip.children[pos]?.offsetLeft||0)-strip.clientWidth/2+30;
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
  items=rows.filter(x=>a.project?x.project?.id===a.project.id:!x.project&&x.category===a.category&&isInspiration(x)===isInspiration(a)).sort((x,y)=>(x.project?.position??0)-(y.project?.position??0));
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
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  dlg.classList.remove('expanded');full.textContent='Pełny ekran';
  from?.focus({preventScroll:true});scrollTo(0,scroll)};
 q('[data-close]').onclick=leave;
 q('[data-prev]').onclick=()=>go(pos-1);q('[data-next]').onclick=()=>go(pos+1);
 q('[data-zoom]').onclick=()=>zoom(!frame.classList.contains('zoom'));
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
 function tile(a){
  const fig=make('figure'),pic=image(a);
  if(layout&&layout!=='3')pic.removeAttribute('sizes');
  pic.width=640;pic.height=450;pic.srcset=a.src+'?size=small 1x, '+a.src+' 2x';
  if(layout&&layout!=='3')pic.removeAttribute('srcset');
  if(a.project){
   const link=make('a',null,'gallery-project-link');
   link.href='/realizacje/'+a.project.slug;
   pic.alt='';link.append(pic,make('span',a.project.title,'gallery-project-title'));
   fig.append(link,heart(projectOf(a),''));
  }else{
   const b=action('',()=>open(a,b,true));b.setAttribute('aria-label','Powiększ: '+a.alt);b.append(pic);
   fig.append(b,heart(idOf(a),''));
   if(isInspiration(a))fig.append(make('figcaption','Inspiracja · '+photoTitle(a)));
  }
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
   const next=covers.slice(shown,shown+batch).map(tile);
   wrap.append(...next);
   if(layout==='2')requestAnimationFrame(()=>wrap.onscroll?.());
   shown+=next.length;
   progress.textContent='Wyświetlono '+shown+' z '+covers.length;
   if(shown===covers.length)more.remove();
   more.textContent='Pokaż więcej';
   if(focus)next[0]?.querySelector('a,button')?.focus();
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
   const r=await fetch('/api/gallery');if(!r.ok)throw Error();
   rows=await r.json();openSaved.disabled=false;
   if(meeting){
    const slugs=(params.get('projekty')||'').split(',').slice(0,20);
    const channel=params.get('sesja');
    items=slugs.flatMap(slug=>rows.filter(a=>a.project&&a.project.slug===slug).sort((a,b)=>a.project.position-b.project.position));
    if(!items.length||!/^[a-f0-9-]{36}$/.test(channel)){status.textContent='Brak dostępnych realizacji.';return}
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
   window.vikiEvent('Galeria');
   const nav=document.querySelector('.studio-filters'),filters=nav?[...nav.querySelectorAll('a')]:[];
   const keys=['',...Object.keys(names)];
   const galleryPage=!category;
   const galleryUrl=key=>(layout?location.pathname:'/galeria.html')+(key?'?kategoria='+encodeURIComponent(key):'');
   const readCategory=()=>{const key=new URLSearchParams(location.search).get('kategoria');return galleryPage&&Object.hasOwn(names,key)?key:category||''};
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
   grid.before(label,note,clearSearch);
   if(rows.length>12||rows.some(x=>x.project)){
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
    const works=matching.filter(x=>!isInspiration(x));
    const examples=matching.filter(isInspiration);
    status.hidden=true;note.textContent=query.length?(matching.length?'Wyniki: '+matching.length:'Brak wyników. Spróbuj podać kategorię lub sam kolor.'):'';
    clearSearch.hidden=!(query.length&&!matching.length);
    if(works.length)group(grid,works);
    if(examples.length){
     const section=make('section',null,'gallery-examples'),heading=make('h2','Inspiracje ');
     heading.append(make('i','aranżacyjne'));
     heading.id='inspiracje-aranzacyjne';section.setAttribute('aria-labelledby',heading.id);
     section.append(heading,make('p','Pomysły na Twoje wnętrze. To nie są realizacje naszej pracowni.','gallery-examples-note'));
     grid.append(section);group(section,examples);
    }
    if(!matching.length&&!query.length)note.textContent='Nie ma jeszcze zdjęć w tej kategorii.';
   }
   function refreshFilters(){
    filters.forEach((a,i)=>{if(keys[i]===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
   }
   if(galleryPage)filters.forEach((a,i)=>{
    const key=keys[i];a.href=galleryUrl(key);
    a.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;event.preventDefault();if(active===key)return;active=key;history.pushState({galleryQuery:search.value},'',galleryUrl(key));refreshFilters();render()});
   });
   function restoreSearch(){
    search.value=history.state?.galleryQuery||'';
    label.hidden=!search.value;
    searchToggle?.setAttribute('aria-expanded',String(!label.hidden));
   }
   search.oninput=()=>{
    history.replaceState({...history.state,galleryQuery:search.value},'',location.href);
    render();
   };
   restoreSearch();refreshFilters();render();
   window.addEventListener('popstate',()=>{const key=readCategory();if(key!==active||search.value!==(history.state?.galleryQuery||'')){restoreSearch();active=key;refreshFilters();render()}restore()});restore();
   const openFromHeader=()=>{if(location.hash==='#moje-inspiracje'){showCollection();history.replaceState(history.state,'',location.pathname+location.search)}};
   openFromHeader();window.addEventListener('hashchange',openFromHeader);
   if(location.hash.startsWith('#kolekcja='))showCollection(location.hash.slice(10).split(',').slice(0,30));
  }catch{status.hidden=false;status.textContent='Nie udało się wczytać zdjęć.';const retry=action('Spróbuj ponownie',()=>location.reload());retry.className='secondary';status.after(retry);}
 })();
})();
