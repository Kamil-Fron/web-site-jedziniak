const editions=[
 ['Cinematic','Światło i drewno. Pełny kadr, spokojne zbliżenie i płynna zmiana co osiem sekund.'],
 ['Architectural Editorial','Asymetryczna rozkładówka. Kremowy margines, duża typografia i ręczna zmiana stron.'],
 ['Immersive Premium','Wnętrze na całym ekranie. Centralny tytuł, gest przesunięcia i wybór kadru z miniatur.']
]
const svg=path=>`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
const arrow=svg('M2 12h19m-7-7 7 7-7 7')
const prev=`<button type="button" data-prev aria-label="Poprzedni kadr">${arrow}</button>`
const next=`<button type="button" data-next aria-label="Następny kadr">${arrow}</button>`
const brand='<a class="vm-brand" href="/">VIKI MEBLE<small>PRACOWNIA STOLARSKA</small></a>'
const links='<a href="#offer">Oferta</a><a href="/galeria.html">Realizacje</a><a href="#about">Pracownia</a><a href="#contact">Kontakt</a>'
const planDown=svg('M12 4v15m-6-6 6 6 6-6'),planAcross=svg('M5 19 19 5M6 5h13v13')
const plan='<a class="vm-plan" href="#zaplanuj">Zaplanuj meble '+planDown+'</a>'
const nav=`<header class="vm-nav">${brand}<nav aria-label="Menu główne">${links}</nav><div>
<a class="vm-heart" aria-label="Moje inspiracje" href="/galeria.html#moje-inspiracje">${svg('M12 21 3 12C-3 5 7-1 12 6 17-1 27 5 21 12Z')}</a>${plan}
<button class="vm-menu" aria-label="Otwórz menu" aria-controls="vm-dialog" aria-expanded="false">${svg('M2 8h20M2 16h20')}</button></div></header>
<dialog id="vm-dialog" aria-label="Menu główne"><button autofocus aria-label="Zamknij menu">${svg('M4 4l16 16M20 4 4 20')}</button>
<nav>${links}<a href="#process">Jak pracujemy</a>${plan}</nav></dialog>`
const albumScript='<script defer src="/js/inspirations.js?v=notes7"></script>'
const css='<link rel="preload" href="/design/cg3.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/design/type.css"><link rel="stylesheet" href="/design/hero.css?v=hero-arrows1"><link rel="stylesheet" href="/design/mobile.css?v=hero-arrows1">'
const pic=(i)=>`<picture data-kind="ai"><source media="(max-width: 760px) and (orientation: portrait)" width="800" height="918" srcset="/design/${i}-480.webp 480w, /design/${i}-800.webp 800w" sizes="100vw"><img width="1600" height="900" src="/design/${i}-1600.webp" srcset="/design/${i}-1200.webp 1200w, /design/${i}-1600.webp 1600w" sizes="100vw" alt="${['Inspiracja AI · ryflowana wyspa i jasny blat','Inspiracja AI · szałwiowa kuchnia z widokiem na las','Inspiracja AI · ciemne drewno i podświetlony kamień'][i-1]}" ${i===1?'fetchpriority="high"':''}></picture>`
const dimensions=pair=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isSafeInteger(n)&&n>0&&n<=65535)?' width="'+pair[0]+'" height="'+pair[1]+'"':''
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const slideKind=s=>!s||s.demo?'ai':/^zdjęcie przykładowe:/i.test(s.alt||'')?'inspiration':'work'
const badgeFor=(kind,production)=>production?(kind==='ai'?'Inspiracje AI':kind==='inspiration'?'Inspiracja':''):(kind==='ai'?'TEST · Inspiracje AI':kind==='inspiration'?'TEST · Inspiracja':'Wersja testowa')
function frame(slide,first){
 if(!slide)return ''
 const [x,y,z,mx,my,mz]=slide.crop
 const style='--x:'+x+'%;--y:'+y+'%;--z:'+z/100+';--mx:'+mx+'%;--my:'+my+'%;--mz:'+mz/100
 if(slide.demo)return pic(slide.demo).replace('<picture data-kind="ai">',slide.crop.join(',')==='70,50,100,42,50,100'?'<picture data-kind="ai">':'<picture data-kind="ai" style="'+style+'">')
   .replace('fetchpriority="high"','').replace('<img ',first?'<img fetchpriority="high" ':'<img ')
 const mobile=slide.mobile?'<source media="(max-width:760px) and (orientation:portrait)" srcset="'+escape(slide.mobile)+'"'+dimensions(slide.mobileDimensions)+'>':''
 return '<picture data-kind="'+slideKind(slide)+'" data-slug="'+escape(slide.slug||'')+'" style="'+style+'">'+mobile+'<img'+(dimensions(slide.dimensions)||' width="1600" height="900"')+' src="'+escape(slide.src)+'" alt="'+escape(slide.alt)+'" '+(first?'fetchpriority="high"':'')+'></picture>'
}
export function hero(n,state,production=false){
 const items=state?.slides
 const first=items?.[state.start]
 const start=state?.start||0
 const art=items?frame(first,true)+'<template>'+items.filter((_,i)=>i!==start).map(s=>frame(s,false)).join('')+'</template>':pic(1)+'<template>'+pic(2)+pic(3)+'</template>'
 const badge=badgeFor(slideKind(first),production)
 const arrows=n===3&&items?.length!==1
 const playing=n===1||(state?.auto&&items.length>1)
 return `<section data-start="${start}" data-delay="${state?.seconds||8}" data-mode="${production?'prod':'test'}" class="vm-hero" aria-label="Inspiracje kuchenne" aria-roledescription="karuzela">
 <div class="vm-art">${art}</div>
 <div class="vm-copy"><div class="vm-over">Pracownia stolarska · Głobikowa</div>
 <h1>${escape(state?.title??"Meble, z którymi")} <em>${escape(state?.accent??"dobrze się mieszka.")}</em></h1>
 <p>${escape(state?.description??"Projektujemy i wykonujemy meble na wymiar, dopasowane do Twojego wnętrza i codziennych potrzeb.")}</p>
 <div class="vm-links"><a href="/galeria.html">Zobacz realizacje ${arrow}</a><a href="#contact">Porozmawiajmy</a></div></div>
 <div class="vm-foot"><span${production?'':' aria-label="Wersja testowa VikiMeble"'}><i class="vm-badge" style="font-style:normal">${badge}</i>${items?.some(s=>s.slug)?'<a class="vm-origin" '+(state.coverSlug?'href="/realizacje/'+escape(state.coverSlug)+'"':'hidden')+'>Zobacz projekt</a>':''}</span>
 <div class="vm-control${arrows?' vm-control-arrows':''}" role="group" aria-label="Wybór kadru">
 ${arrows?prev:''}
 ${n===3?(items?.length===1?[]:[1,2,3].slice(0,items?.length??3)).map(i=>`<button data-index="${i}" aria-label="Kadr ${i}" aria-pressed="${i===start+1}"><img width="88" height="54" src="${escape(items?.[i-1]?.thumb||"/design/"+(items?.[i-1]?.demo||i)+"-160.webp")}" alt=""></button>`).join(''):`<div class="vm-counter"><b>01</b><i></i>03</div>
 ${prev}${next}`}
 ${arrows?next:''}
 ${playing?`<button data-play aria-label="Zatrzymaj pokaz">${svg('M8 5v14M16 5v14')}${svg('M6 4v16l13-8Z')}</button>`:''}</div>
 <a href="#offer" aria-label="Przejdź do oferty">${svg('M12 2v20M5 15l7 7 7-7')}</a></div>
 <span class="vm-msg" role="status"></span></section>`
}
const compare=`<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Trzy kierunki | VikiMeble</title>${css}</head>
<body class="vm-book">${brand}<main><h1>Jedna pracownia, <em>trzy spojrzenia.</em></h1>
<div>${editions.map(([name,desc],i)=>`<a href="/design/hero-0${i+1}"><img src="/design/preview-${i+1}.webp" width="800" height="500" alt=""><small>0${i+1}</small><h2>${name}</h2><p>${desc}</p><strong>Otwórz wariant ${arrow}</strong></a>`).join('')}</div>
<p>TEST V2 · Wizualizacje AI przedstawiają inspiracje. Nie są realizacjami pracowni.</p></main></body></html>`
export async function designPage(env,req,path,state){
 let html=compare
 if(path!=='/design'){
  const n=Number(path.at(-1))
  const home=await env.ASSETS.fetch(new Request(new URL('/index.html',req.url)))
  if(!home.ok)return home
  const source=await home.text()
  const start=source.indexOf('<div class="stage-note"'),end=source.indexOf('<div class="wrap studio-strip">')
  if(start<0||end<=start)return new Response('Podgląd niedostępny',{status:503})
  const head=source.slice(0,start).replace('initial-scale=1','initial-scale=1, viewport-fit=cover')
    .replace('<title>',`<title>${editions[n-1][0]} · `)
    .replace('</head>',`${css}<script src="/design/hero.js?v=plan-focus1" defer></script></head>`)
    .replace('studio home-page',`studio home-page vm vm-${n}`)
  html=head+'<a class="skip-main" href="#main">Przejdź do treści</a>'+nav+'<main id="main">'+hero(n,state,env.STAGE_MODE==='production')+source.slice(end)
 }
 return new Response(req.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow'}})
}

const innerNav=nav.replaceAll(plan,plan.replace('#zaplanuj','/index.html#zaplanuj').replace(planDown,planAcross))
 .replaceAll('href="#','href="/index.html#').replace('<nav>','<nav aria-label="Menu mobilne">')
 .replace('class="vm-brand" href="/"','class="vm-brand" href="/index.html"')
const assets=css+'<script src="/design/hero.js?v=plan-focus1" defer></script>'
export function preview(state,production=false){
 return '<!doctype html><html lang="pl"><head><meta charset="utf-8"><link rel="stylesheet" href="/css/studio.css">'+assets+'</head><body class="studio home-page vm vm-3">'+nav+'<main>'+hero(3,state,production)+'</main></body></html>'
}
export async function withNavigation(response){
 if(!response.ok||!response.body)return response
 let page=await response.text()
 if(/src="\/js\/(project-view|studio-gallery)\.js/.test(page)){
  page=page.replace('<head>','<head><script defer src="/design/frame.js"></script>')
   .replace('<meta charset="utf-8">','<meta charset="utf-8"><link rel="stylesheet" href="/design/frame.css">')
  if(page.includes('id="gallery-grid"'))page=page.replace('</head>','<link rel="stylesheet" href="/design/gallery.css"></head>')
  if(!page.includes('/design/frame.js'))page=page.replace('<html lang="pl">','<html lang="pl"><head><script defer src="/design/frame.js"></script>')
 }
 if(!page.includes('/js/inspirations.js'))page=page.replace('<head>','<head>'+albumScript)
 const header=/<header class="studio-header">[\s\S]*?<\/header>/
 page=page.replace(/(?:<\/head>\s*)?<body class="studio/,assets+'</head><body class="studio vm vm-inner')
 if(header.test(page))page=page.replace(header,innerNav)
 else page=page.replace('<main ',innerNav+'<main ')
 const headers=new Headers(response.headers)
 for(const key of ['content-length','content-encoding','etag','last-modified'])headers.delete(key)
 return new Response(page,{headers})
}
