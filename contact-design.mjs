import {visiblePhoto} from './demo-visibility.mjs';
import {materialPage} from './material-design.mjs'

const editions=[
 ['Zaproszenie','Jasna, redakcyjna kompozycja z fotografią obok formularza.'],
 ['Wieczór w kuchni','Panoramiczne wnętrze i jasny formularz na tle fotografii.'],
 ['List do pracowni','Spokojna, symetryczna kompozycja z miejscem na wiadomość.']
]
const href=i=>'/design/kontakt-0'+(i+1)+'#contact'
const index=`<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kontakt · VikiMeble</title><link rel="stylesheet" href="/design/type.css"><link rel="stylesheet" href="/design/offer.css"></head>
<body class="of-book"><main><small>VikiMeble · Immersive Premium · TEST V2</small><h1>Kontakt <i>z pracownią</i></h1>
<div>${editions.map(([name,text],i)=>`<a href="${href(i)}"><img alt="" src="/design/contact-view-${i+1}.webp"><small>Wariant 0${i+1} ↗</small><h2>${name}</h2><p>${text}</p></a>`).join('')}</div>
<p>Formularze zapisują zgłoszenia na TEST V2. Używaj tylko przykładowych danych i zdjęć.</p><a href="/#contact">Zobacz obecną sekcję ↗</a></main></body></html>`

export async function contactPage(env,req,path){
 let html=index
 if(path!=='/design/kontakt'){
  const live=path==='/'
  const i=live?1:Number(path.at(-1))-1
  const cover=live?await env.DB.prepare("SELECT f.filename FROM page_covers c JOIN public_photos f ON f.id=c.photo WHERE c.slot='contact' AND f.project IS NOT NULL"+(env.hideDemoProjects?' AND '+visiblePhoto('f.'):'')).first():null
  const background=cover?' style="--contact-photo:url(/images/'+encodeURIComponent(cover.filename).replaceAll('(','%28').replaceAll(')','%29')+')"':''
  const home=await materialPage(env,new Request(req.url),'/')
  if(!home.ok)return home
  const source=await home.text()
  const original=source.match(/<section class="studio-contact" id="contact"[\s\S]*?<\/form><\/div><\/section>/)?.[0]
  if(!original)return new Response('Podgląd niedostępny',{status:503})
  const nav=live?'':`<nav aria-label="Porównanie wariantów kontaktu"><a href="/design/kontakt">Porównaj warianty</a>${editions.map(([name],j)=>`<a href="${href(j)}" aria-label="${name}" ${i===j?'aria-current="page"':''}>0${j+1}</a>`).join('')}</nav>`
  const section=original.replace('class="studio-contact"',`class="studio-contact ct ct-${i+1}"${background}`)
   .replace('Porozmawiajmy o Twoich meblach.', 'Porozmawiajmy <i>o Twoich meblach.</i>')
   .replace('Masz pytanie? Napisz kilka zdań. Jeśli chcesz omówić konkretną zabudowę, możesz dołączyć wymiary lub zdjęcia. Nie musisz mieć gotowego projektu.', 'Nie musisz mieć gotowego projektu. Opisz swój pomysł lub po prostu zadaj pytanie.')
   .replace('</div><form',i===0?'<img class="ct-photo" alt="" src="/design/2-1200.webp" loading="lazy"></div><form':'</div><form')
   .replace('</form></div></section>',`</form></div>${nav}</section>`)
  html=source.replace(original,()=>section).replace('<title>',live?'<title>':`<title>${editions[i][0]} · `)
   .replace('</head>','<link rel="stylesheet" href="/design/contact.css"></head>')
  if(live)html=html.replace('class="studio home-page vm vm-3"','class="studio home-page vm vm-3 vm-home-live"')
   .replace(/<header class="vm-nav">[\s\S]*?<\/dialog>/,menu=>menu.replaceAll('<a href="/galeria.html">Realizacje</a>',''))
 }
 return new Response(req.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'}})
}
