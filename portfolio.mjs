import {publicSite as isPublicSite} from './release-profile.mjs';
// Keep these public landmarks aligned with galeria.html (site layout, not project data).
const siteHeader=`<header class="studio-header"><div class="wrap studio-nav"><a class="brand" href="/index.html"><span><i>VIKI</i> MEBLE</span><small>PRACOWNIA STOLARSKA</small><span class="brand-home">Strona główna</span></a><nav class="full-nav" aria-label="Menu główne"><a href="/index.html#offer">Oferta</a><a href="/galeria.html">Realizacje</a><a href="/index.html#process">Jak pracujemy</a><a href="/index.html#about">O pracowni</a></nav><details class="small-nav"><summary>Menu</summary><nav aria-label="Menu mobilne"><a href="/index.html#offer">Oferta</a><a href="/galeria.html">Realizacje</a><a href="/index.html#process">Jak pracujemy</a><a href="/index.html#about">O pracowni</a><a href="/index.html#contact" data-mobile-contact>Kontakt</a></nav></details><a class="cta cta-small" href="/index.html#contact">Omów projekt <span aria-hidden="true">↗</span></a></div></header>`;
const siteFooter=`<footer class="studio-footer viki-footer"><div class="wrap viki-footer-inner"><div class="viki-footer-top"><div><a class="brand" href="/index.html"><span><i>VIKI</i> MEBLE</span><small>PRACOWNIA STOLARSKA</small><span class="brand-home">Strona główna</span></a><p class="viki-footer-description">Meble na wymiar, od pomiaru po montaż.</p></div><nav aria-label="Na skróty"><p class="viki-footer-kicker">Na skróty</p><ul><li><a href="/index.html#offer">Oferta</a></li><li><a href="/galeria.html">Realizacje</a></li><li><a href="/index.html#process">Jak pracujemy</a></li></ul></nav><div><p class="viki-footer-kicker">Kontakt</p><p><span data-viki-contact>Piotr Jedziniak</span><br><span data-viki-location>Głobikowa, okolice Dębicy</span></p><p data-viki-area hidden></p><ul data-viki-links></ul><ul><li><a href="/index.html#contact">Napisz do pracowni <span aria-hidden="true">↗</span></a></li></ul></div></div><div class="viki-footer-bottom"><p>© <span data-viki-company>VikiMeble</span></p><a href="/login">Panel administracyjny</a></div></div></footer>`;
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const basePath='/realizacje/';
const comparisonLabels={
 'Przed i po':['Przed','Po'],
 'Projekt i realizacja':['Projekt','Realizacja'],
 'Otwarta i zamknięta':['Otwarta','Zamknięta'],
 'Światło włączone i wyłączone':['Światło włączone','Światło wyłączone']
};
const projectLabels={town:'Miejscowość',year:'Rok',colors:'Kolory',style:'Styl',layout:'Układ',materials:'Materiały',accessories:'Akcesoria',fronts:'Fronty',top:'Blat'};

export async function portfolio(env,url,head){
 const db=env.DB,path=url.pathname;
 const origin=env.PUBLIC_ORIGIN;
 const publicSite=isPublicSite(env,url);
 const root=publicSite?origin:url.origin;
 const send=(text,type,status=200)=>new Response(head?null:text,{status,headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'private, no-store',...(!publicSite&&{'X-Robots-Tag':'noindex, nofollow'})}});
 const missing=()=>send('Nie znaleziono realizacji.','text/plain',404);
 if(path==='/robots.txt')return send(publicSite?'User-agent: *\nDisallow: /admin/\nDisallow: /api/\nSitemap: '+root+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n','text/plain');
 if(path==='/sitemap.xml'){
  if(!publicSite)return missing();
  const {results}=await db.prepare("SELECT slug FROM projects WHERE published=1 AND slug NOT LIKE 'demo-v2-%' AND EXISTS(SELECT 1 FROM project_photos WHERE project=projects.id) ORDER BY slug").all();
  return send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/','/galeria.html',...results.map(x=>basePath+x.slug)].map(path=>'<url><loc>'+escape(root+path)+'</loc></url>').join('')+'</urlset>','application/xml');
 }
 const slug=path.slice(basePath.length);
 if(publicSite&&slug.startsWith('demo-v2-'))return missing();
 if(!/^[a-z0-9-]{1,100}$/.test(slug))return missing();
 const {results}=await db.prepare('SELECT id,title,details,alt,filename,category FROM public_photos WHERE slug=? AND published=1 ORDER BY position').bind(slug).all();
 if(!results.length)return missing();
 const p=results[0],d=JSON.parse(p.details),canonical=root+path;
 const title=(d.seoTitle||p.title)+' | VikiMeble';
 const description=d.seoDescription||d.summary||d.description?.slice(0,160)||p.title+' — zdjęcia realizacji pracowni VikiMeble.';
 const images=results.map(x=>({'@type':'ImageObject',contentUrl:root+'/images/'+x.filename,caption:x.alt}));
 const graph={'@context':'https://schema.org','@graph':[
  {'@type':'LocalBusiness','@id':root+'/#firma',name:'VikiMeble',url:root+'/'},
  {'@type':'WebSite',url:root+'/',name:'VikiMeble',publisher:{'@id':root+'/#firma'}},
  {'@type':'WebPage',url:canonical,name:title,description,image:images},
  {'@type':'BreadcrumbList',itemListElement:[['VikiMeble','/'],['Realizacje','/galeria.html'],[p.title,path]].map(([name,href],i)=>({'@type':'ListItem',position:i+1,name,item:root+href}))}
 ]};
 const facts=Object.entries(projectLabels).filter(([key])=>d[key]).map(([key,label])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(d[key])+'</dd></div>').join('');
 const before=results.find(x=>x.id===d.compare?.left),after=results.find(x=>x.id===d.compare?.right),pair=comparisonLabels[d.compare?.label];
 const compare=before&&after&&pair?`<section class="project-comparison" aria-labelledby="project-comparison-title"><h2 id="project-comparison-title">${escape(d.compare.label)}</h2><div class="project-pair">${[before,after].map((x,i)=>`<figure><img width="600" height="400" loading="lazy" src="/images/${escape(x.filename)}?size=small" alt="${escape(x.alt)}"><figcaption>${escape(pair[i])}</figcaption></figure>`).join('')}</div></section>`:'';
 const daylight=env.STAGE_MODE==='test'||env.STAGE_MODE==='production'
 const categories={kuchnia:'Kuchnie',salon:'Salon',sypialnia:'Szafy i garderoby',lazienka:'Łazienki',inne:'Inne zabudowy'}
 const categoryName=categories[p.category]||'Realizacja'
 const demo=slug.startsWith('demo-v2-')
 const galleryCategory=url.searchParams.get('kategoria'),gallerySearch=(url.searchParams.get('szukaj')||'').slice(0,100)
 const galleryQuery=new URLSearchParams()
 if(Object.hasOwn(categories,galleryCategory))galleryQuery.set('kategoria',galleryCategory)
 if(gallerySearch)galleryQuery.set('szukaj',gallerySearch)
 const galleryReturn='/galeria.html'+(galleryQuery.size?'?'+galleryQuery:'')
 const backLink=`<a class="project-gallery-return" href="${escape(galleryReturn)}"><span aria-hidden="true">←</span> Wróć do realizacji</a>`
 const words=p.title.trim().split(/\s+/)
 const headline=words.length>1?escape(words.shift())+' <i>'+escape(words.join(' '))+'</i>':escape(p.title)
 const pictures=results.map((x,i)=>`<a data-project-image data-photo-id="${x.id}" data-pins="${escape(JSON.stringify((d.points||[]).filter(point=>point.photo===x.id)))}" href="/images/${escape(x.filename)}" aria-label="Powiększ zdjęcie ${i+1}"><img width="720" height="480" src="/images/${escape(x.filename)}${i?'?size=small':''}" alt="${escape(x.alt)}" ${i?'loading="lazy"':'fetchpriority="high"'}></a>`)
 if(daylight)pictures[0]=pictures[0].replace('</a>','<span aria-hidden="true">⤢　1 / '+pictures.length+'</span></a>')
 const tiles=daylight?pictures.slice(1):pictures
 const album=tiles.length?`<section class="day-album" aria-labelledby="project-photos-title"><h2 id="project-photos-title">Zdjęcia realizacji</h2><div class="project-photos">${tiles.join('')}</div></section>`:''
 return send(`<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${escape(canonical)}">
 <meta property="og:locale" content="pl_PL"><meta property="og:image:alt" content="${escape(p.alt||p.title)}">
 <meta property="og:type" content="article"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}">
 <meta property="og:url" content="${escape(canonical)}"><meta property="og:image" content="${escape(images[0].contentUrl)}">
 <link rel="stylesheet" href="/css/styles.css"><link rel="stylesheet" href="/css/studio.css">
 <script type="application/ld+json">${JSON.stringify(graph).replaceAll('<','\\u003c')}</script>
 <link rel="stylesheet" href="/css/viki-content.css?v=gallery-return1">
 <script src="/js/studio.js" defer></script>
 ${daylight?'<link rel="stylesheet" href="/design/daylight.css">':''}
 <script src="/js/project-view.js" defer></script>
 <script src="/js/site-settings.js?v=studio2" defer></script>
 <body class="studio inside project-public"><a class="skip-main" href="#main">Przejdź do treści</a>${siteHeader}<main class="wrap project-page${daylight?' daylight':''}" id="main">
 ${daylight?'<div class="day-frame"><nav class="breadcrumb project-breadcrumb" aria-label="Ścieżka">'+backLink+'</nav>'+pictures[0]:` <nav class="breadcrumb project-breadcrumb" aria-label="Ścieżka">${backLink}</nav>
`}
  <div class="project-intro">${daylight?'<small>'+(demo?'Projekt DEMO · ':'')+escape(categoryName)+'</small>':''}<h1>${daylight?headline:escape(p.title)}</h1>${demo?'<p class="project-demo">Projekt demonstracyjny na potrzeby podglądu.</p>':''}${d.summary?'<p>'+escape(d.summary)+'</p>':''}
 <div class="project-actions"><a class="cta" href="/index.html?wybor=p${encodeURIComponent(slug)}#contact">Zapytaj o podobne meble</a><button type="button" class="secondary" data-save-project="p${escape(slug)}" hidden>Zapisz inspirację</button></div><p data-project-feedback role="status"></p></div>
 ${daylight?'</div>'+album:''}
 ${Array.isArray(d.points)&&results.some(x=>x.id===d.points[0]?.photo)?(daylight?'<noscript>':'')+'<p><a href="/galeria.html?realizacja='+encodeURIComponent(slug)+'&amp;foto='+encodeURIComponent(d.points[0].photo)+'">Obejrzyj detale na zdjęciach</a></p>'+(daylight?'</noscript>':''):''}
 ${compare}
 ${daylight?'':album}

 ${d.description||facts?('<section class="project-facts" aria-labelledby="project-facts-title"><h2 id="project-facts-title">O realizacji</h2>'+(d.description&&d.description!==d.summary?'<p>'+escape(d.description)+'</p>':'')+(facts?'<dl>'+facts+'</dl>':'')+'</section>'):''}
 </main>${siteFooter}</body></html>`, 'text/html');
}
