import {withNavigation} from './design.mjs'
const versions=[
 ['Album pracowni','Duże fotografie w zmiennym rytmie. Pierwsze ujęcie otwiera każdą serię.'],
 ['Panorama','Przesuwaj kadry w poziomie lub użyj strzałek.'],
 ['Katalog','Porównuj więcej realizacji na jednym ekranie.']
]
const href=i=>'/design/realizacje-0'+(i+1)
const index=`<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Realizacje · VikiMeble</title><link rel="stylesheet" href="/design/type.css"><link rel="stylesheet" href="/design/offer.css"></head>
<body class="of-book"><main><small>VikiMeble · Immersive Premium · TEST V2</small><h1>Realizacje <i>pracowni</i></h1>
<div>${versions.map(([name,text],i)=>`<a href="${href(i)}"><img alt="" src="/design/gallery-view-${i+1}.webp"><small>Wariant 0${i+1} ↗</small><h2>${name}</h2><p>${text}</p></a>`).join('')}</div>
<p>Miniatury pokazują układ na przykładowych aranżacjach. Podglądy korzystają z aktualnej galerii.</p><a href="/galeria.html">Obecna galeria ↗</a></main></body></html>`

export async function galleryDesign(env,req,path){
 let html=index
 if(path!=='/design/realizacje'){
  const live=path==='/galeria.html'
  const i=live?0:Number(path.at(-1))-1
  const page=await withNavigation(await env.ASSETS.fetch(new Request(new URL('/galeria.html',req.url))))
  if(!page.ok)return page
  const nav=live?'':`<nav class="gr-compare" aria-label="Porównanie galerii"><a href="/design/realizacje">Porównaj warianty</a>${versions.map(([name],j)=>`<a href="${href(j)}" aria-label="${name}" ${i===j?'aria-current="page"':''}>0${j+1}</a>`).join('')}</nav>`
  html=(await page.text()).replace('<title>',`<title>${versions[i][0]} · `)
   .replace('</head>','<link rel="stylesheet" href="/design/gallery.css"></head>')
   .replace('<main id="main">',`<main id="main" class="gr gr-${i+1}${live?' gr-album':''}">`)
   .replace('<h1>Realizacje</h1>',`<h1>Realizacje <i>pracowni</i></h1>${nav}`)
   .replace('data-category=""','data-category="" data-layout="'+(i+1)+'"')
 }
 return new Response(req.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'}})
}
