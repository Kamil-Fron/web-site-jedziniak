import {offerPage} from './offer-design.mjs'

const versions=[
 ['Próbnik','Zestaw trzy palety barw z aranżacjami wnętrz.'],
 ['Tryptyk','Rozsuń kadry i obejrzyj detale z bliska.'],
 ['W środku kuchni','Wybierz punkt na zdjęciu, żeby poznać detal.']
]
const palettes=[
 ['Ciepły dąb','Miodowy odcień drewna, piaskowy blat i ciepła biel. Zobacz, jak światło podkreśla rysunek słojów.'],
 ['Szałwia','Przygaszona zieleń frontów łagodzi kontrast między jasnym blatem a drewnem.'],
 ['Ciemny orzech','Głęboki brąz wydobywa jasne żyłki kamienia. Ciepłe światło pod szafkami podkreśla wzór.']
]
const details=[
 ['Fronty','Pionowy rysunek drewna łączy wysokie szafki w spokojną, jednolitą powierzchnię.'],
 ['Blat','Przy wyborze blatu warto obejrzeć próbkę obok frontu, w dziennym i wieczornym świetle.'],
 ['Wyspa','Rytm pionowych listew zmienia się wraz ze światłem. Od strony jadalni warto zostawić miejsce na kolana.']
]
const url=i=>'/design/materialy-0'+(i+1)+'#materialy-viki'
const style='<link rel="stylesheet" href="/design/material.css">'
const image=i=>`<img alt="" src="/design/${i+1}-1200.webp" srcset="/design/${i+1}-800.webp 800w, /design/${i+1}-1600.webp 1600w" sizes="(max-width:760px) 100vw, 65vw">`
const index=`<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Materiały i detale · VikiMeble</title><link rel="stylesheet" href="/design/type.css"><link rel="stylesheet" href="/design/offer.css"></head>
<body class="of-book"><main><small>VikiMeble · Immersive Premium · TEST V2</small><h1>Materiały <i>i detale</i></h1><div>${versions.map(([name,text],i)=>`<a href="${url(i)}"><img alt="" src="/design/material-view-${i+1}.webp"><small>Wariant 0${i+1} ↗</small><h2>${name}</h2><p>${text}</p></a>`).join('')}</div><a href="/#materialy-viki">Zobacz obecną sekcję ↗</a></main></body></html>`

function section(n){
 const data=n===1?palettes:details
 const label='<small>Materiały i detale</small>'
 const controls=data.map(([name],i)=>`<button type="button" aria-pressed="${!i}" aria-label="${name}" data-choice="${i}">${n===1?'<span></span>'+name:n===2?image(i)+'<span>0'+(i+1)+'</span>'+name:'0'+(i+1)}</button>`).join('')
 const info=`<div class="mt-info" aria-live="polite">${data.map(([name,text],i)=>`<div data-note="${i}" ${i?'hidden':''}><h3>${name}</h3><p>${text}</p></div>`).join('')}</div>`
 const marks='<div class="mt-marks"><div><b>Płyty i dekory</b>Pfleiderer, Egger, Swiss Krono, Kronospan</div><div><b>Okucia i akcesoria</b>Blum, Sevroll, GTV</div></div>'
 const heading=`${label}<h2>${['Kolory <i>wnętrza</i>','Z bliska <i>widać więcej</i>','Kuchnia <i>w detalach</i>'][n-1]}</h2>`
 const body=n===1?`<div class="mt-photo">${data.map((_,i)=>image(i)).join('')}</div><div>${heading}<div class="mt-pick">${controls}</div>${info}${marks}</div>`
 :n===2?`${heading}<div class="mt-panels">${controls}</div>${info}${marks}`
 :`<div class="mt-scene"><img src="/design/1-1600.webp" alt="Kuchnia z drewnianą zabudową po lewej i wyspą z jasnym blatem">${controls}</div><div>${heading}<small>Wybierz numer na zdjęciu</small>${info}${marks}</div>`
 return `<section id="materialy-viki" class="mt mt-${n}" aria-label="Materiały i detale"><div class="mt-inner">${body}</div>
 <div class="mt-end"><span>Przykładowe aranżacje</span><a href="#contact">Zapytaj o materiały ↘</a></div>
 <nav aria-label="Porównanie wariantów"><a href="/design/materialy">Porównaj warianty</a>${versions.map(([name],i)=>`<a href="${url(i)}" aria-label="${name}" ${i+1===n?'aria-current="page"':''}>0${i+1}</a>`).join('')}</nav></section>`
}

export async function materialPage(env,req,path){
 let html=index
 if(path!=='/design/materialy'){
  const n=Number(path.at(-1))
  const home=await offerPage(env,new Request(req.url),'/')
  if(!home.ok)return home
  const source=await home.text()
  const original=source.match(/<section [^>]*id="materialy-viki"[^>]*>[\s\S]*?<\/section>/)?.[0]
  if(!original)return new Response('Podgląd niedostępny',{status:503})
  html=source.replace(original,()=>section(n)).replace('<title>',`<title>${versions[n-1][0]} · `)
   .replace('</head>',style+'<script defer src="/design/material.js"></script></head>')
 }
 return new Response(req.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'}})
}
