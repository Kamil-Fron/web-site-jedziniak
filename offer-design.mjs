import {designPage} from './design.mjs'
import {readHero} from './hero-settings.mjs'

const variants=[
 ['Atlas wnętrz','Pięć kategorii na jednej planszy. Wybierz zdjęcie, żeby otworzyć galerię.'],
 ['Indeks pracowni','Wybierz nazwę, żeby zmienić zdjęcie. Strzałka prowadzi do galerii.'],
 ['Spacer po domu','Przesuwaj zdjęcia lub wybieraj pomieszczenia z dolnego paska.']
]
const style='<link rel="stylesheet" href="/design/offer.css">'
const arrow='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>'
const number=i=>'0'+(i+1)
const link=i=>'/design/oferta-'+number(i)+'#offer'
const compare=`<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Oferta · VikiMeble</title><link rel="stylesheet" href="/design/type.css">${style}</head>
<body class="of-book"><main><small>VikiMeble &nbsp; / &nbsp; Immersive Premium &nbsp; / &nbsp; TEST V2</small>
<h1>Oferta <i>pracowni</i></h1>
<div>${variants.map(([title,text],i)=>`<a href="${link(i)}"><img alt="" src="/design/offer-view-${i+1}.webp"><small>Wariant ${number(i)} ${arrow}</small><h2>${title}</h2><p>${text}</p></a>`).join('')}</div>
<a href="/#offer">Zobacz obecną ofertę ${arrow}</a></main></body></html>`

function section(n,items){
 const map=fn=>items.map(fn).join('')
 const photo=i=>`<img alt="" class="of-photo" src="/design/offer-${i+1}.webp" srcset="/design/offer-${i+1}-sm.webp 540w, /design/offer-${i+1}.webp 1280w" sizes="(max-width:760px) ${n===3?"max(100vw, 110svh)":"100vw"}, ${n===3?'100vw':n===1&&i?'25vw':'50vw'}" decoding="async">`
 const pictures=map((_,i)=>`<div class="of-layer" data-on="${!i}">${photo(i)}</div>`)
 const picker=({name,text},i)=>`<button type="button" data-caption="${text}" data-select="${i}" aria-pressed="${!i}"><span>${number(i)}</span>${name}</button>`
 const heading='<small>Oferta pracowni</small><h2>Meble <i>na wymiar</i></h2>'
 const content=n===1?`${heading}<div class="of-grid">${map(({url,name},i)=>`<a href="${url}">${photo(i)}<span>${number(i)}</span><strong>${name}</strong>${arrow}</a>`)}</div>`
 :n===2?`<div class="of-index"><div class="of-frame">${pictures}<p aria-live="polite">${items[0].text}</p></div>
 <div>${heading}${map((item,i)=>`<div class="of-row">${picker(item,i)}<a href="${item.url}" aria-label="${item.name} — otwórz galerię">${arrow}</a></div>`)}</div></div>`
 :`<div class="of-tour">${pictures}<div class="of-lead" aria-live="polite">${map(({name,url,text},i)=>`<div data-slide="${i}" ${i?'hidden':''}><small>Oferta pracowni &nbsp; / &nbsp; ${number(i)} — 05</small><h2>${name}</h2><p>${text}</p><a href="${url}">Zobacz w galerii ${arrow}</a></div>`)}</div>
 <div class="of-controls"><button type="button" aria-label="Poprzednia kategoria" data-move="-1">${arrow}</button><button type="button" aria-label="Następna kategoria" data-move="1">${arrow}</button></div>
 <div class="of-tabs">${map(picker)}</div></div>`
 return `<section id="offer" class="of-demo of-${n}" aria-label="Oferta">${content}
 <div class="of-foot"><a href="/galeria.html">Cała galeria ${arrow}</a><span>Przykładowe aranżacje</span></div>
 <nav aria-label="Porównanie wariantów"><a href="/design/oferta">Porównaj warianty</a>${variants.map(([name],i)=>`<a href="${link(i)}" aria-label="${name}" ${i+1===n?'aria-current="page"':''}>${number(i)}</a>`).join('')}</nav></section>`
}

export async function offerPage(env,req,path){
 let html=compare
 if(path!=='/design/oferta'){
  const n=Number(path.at(-1))
  const state=await readHero(env.DB)
  const home=await designPage(env,new Request(req.url),'/design/hero-03',state.version||state.cover?state:undefined)
  if(!home.ok)return home
  const source=await home.text()
  const original=source.match(/<section class="wrap studio-section" id="offer">[\s\S]*?<\/section>/)?.[0]
  const items=Array.from((original||'').matchAll(/<a class="offer-link" href="([^"]+)">[\s\S]*?<h3>([^<]+)<\/h3><p>([^<]+)<\/p>/g),
   ([,url,name,text])=>({url,name,text}))
  if(items.length!==5)return new Response('Podgląd oferty niedostępny',{status:503})
  html=source.replace(original,()=>section(n,items)).replace('<title>',`<title>${variants[n-1][0]} · `)
   .replace('</head>',style+'<script defer src="/design/offer.js"></script></head>')
 }
 return new Response(req.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'}})
}
