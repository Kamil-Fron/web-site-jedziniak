import {visiblePhoto} from './demo-visibility.mjs';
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

const base={id:null,version:'',points:details.map(([name,text],i)=>({name,text,x:[10,57,62][i],y:[44,52,80][i]}))}
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
async function load(db,hideDemo=false){
 const row=await db.prepare("SELECT json_extract(config,'$.materials') AS value FROM site_settings WHERE id=1").first()
 const model=row?.value?JSON.parse(row.value):base
 if(model.id===null)return model
 const photo=await db.prepare('SELECT filename,alt FROM public_photos WHERE id=?'+(hideDemo?' AND '+visiblePhoto():'')).bind(model.id).first()
 return photo?{...model,src:'/images/'+encodeURIComponent(photo.filename),alt:photo.alt||'Kuchnia'}:{...base,version:model.version,unavailable:true}
}
export async function materialEditor(db,data,hideDemo=false){
 if(data===undefined)return {model:await load(db,hideDemo),base}
 const {id,version,points}=data
 const valid=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max
 if(!(id===null||Number.isSafeInteger(id)&&id>0)||typeof version!=='string'||!Array.isArray(points)||points.length!==3||
  !points.every(p=>p&&valid(p.name,38)&&valid(p.text,260)&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=9&&p.x<=91&&p.y>=14&&p.y<=86))
  return {error:'Uzupełnij trzy nazwy i opisy oraz sprawdź pozycje punktów.'}
 if(points.some((p,i)=>points.slice(i+1).some(q=>Math.hypot((p.x-q.x)*2.88,(p.y-q.y)*1.8)<49)))
  return {error:'Rozsuń punkty, aby nie nachodziły na siebie na telefonie.'}
 const next={id,version:crypto.randomUUID(),points:points.map(({name,text,x,y})=>({name:name.trim(),text:text.trim(),x,y}))}
 const saved=await db.prepare(`INSERT INTO site_settings(id,revision,config)
  SELECT 1,1,json_object('materials',json(?)) WHERE (? IS NULL OR EXISTS(SELECT 1 FROM public_photos WHERE id=?${hideDemo?' AND '+visiblePhoto():''}))
  AND (?='' OR EXISTS(SELECT 1 FROM site_settings WHERE id=1))
  ON CONFLICT(id) DO UPDATE SET config=json_set(site_settings.config,'$.materials',json_extract(excluded.config,'$.materials'))
  WHERE coalesce(json_extract(site_settings.config,'$.materials.version'),'')=? RETURNING id`)
  .bind(JSON.stringify(next),id,id,version,version).first()
 if(!saved)return {error:'Zdjęcie jest niedostępne lub zmieniono sekcję w innym oknie. Odśwież panel.'}
 return {model:next,base}
}

function section(n,model){
 const data=model?model.points.map(p=>[escape(p.name),escape(p.text)]):n===1?palettes:details
 const label='<small>Materiały i detale</small>'
 const controls=data.map(([name],i)=>`<button type="button" aria-pressed="${!i}" aria-label="${name}" data-choice="${i}" ${model?`style="left:${model.points[i].x}%;top:${model.points[i].y}%"`:''}>${n===1?'<span></span>'+name:n===2?image(i)+'<span>0'+(i+1)+'</span>'+name:'0'+(i+1)}</button>`).join('')
 const info=`<div class="mt-info" aria-live="polite">${data.map(([name,text],i)=>`<div data-note="${i}" ${i?'hidden':''}><h3>${name}</h3><p>${text}</p></div>`).join('')}</div>`
 const marks='<div class="mt-marks"><div><b>Płyty i dekory</b>Pfleiderer, Egger, Swiss Krono, Kronospan</div><div><b>Okucia i akcesoria</b>Blum, Sevroll, GTV</div></div>'
 const heading=`${label}<h2>${['Kolory <i>wnętrza</i>','Z bliska <i>widać więcej</i>','Kuchnia <i>w detalach</i>'][n-1]}</h2>`
 const body=n===1?`<div class="mt-photo">${data.map((_,i)=>image(i)).join('')}</div><div>${heading}<div class="mt-pick">${controls}</div>${info}${marks}</div>`
 :n===2?`${heading}<div class="mt-panels">${controls}</div>${info}${marks}`
 :`<div class="mt-scene"><img src="${model?.src||'/design/1-1600.webp'}" alt="${model?.alt?escape(model.alt):'Kuchnia z drewnianą zabudową po lewej i wyspą z jasnym blatem'}">${controls}</div><div>${heading}<small>Wybierz numer na zdjęciu</small>${info}${marks}</div>`
 const isExample=!model?.src||/^zdjęcie przykładowe:/i.test(model?.alt||'')
 return `<section id="materialy-viki" class="mt mt-${n}" aria-label="Materiały i detale"><div class="mt-inner">${body}</div>
 <div class="mt-end"><span>${isExample?'Przykładowe aranżacje':''}</span><a href="#contact">Zapytaj o materiały ↘</a></div>
 ${model?'':`<nav aria-label="Porównanie wariantów"><a href="/design/materialy">Porównaj warianty</a>${versions.map(([name],i)=>`<a href="${url(i)}" aria-label="${name}" ${i+1===n?'aria-current="page"':''}>0${i+1}</a>`).join('')}</nav>`}</section>`
}

export async function materialPage(env,req,path){
 let html=index
 if(path!=='/design/materialy'){
  const live=path==='/'
  const n=live?3:Number(path.at(-1))
  const home=await offerPage(env,new Request(req.url),'/')
  if(!home.ok)return home
  const source=await home.text()
  const original=source.match(/<section [^>]*id="materialy-viki"[^>]*>[\s\S]*?<\/section>/)?.[0]
  if(!original)return new Response('Podgląd niedostępny',{status:503})
  const model=live?await load(env.DB,!!env.hideDemoProjects):null
  html=source.replace(original,()=>section(n,model)).replace('<title>',live?'<title>':`<title>${versions[n-1][0]} · `)
   .replace('</head>',style+'<script defer src="/design/material.js"></script></head>')
 }
 return new Response(req.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'}})
}
