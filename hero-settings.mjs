import {visiblePhoto} from './demo-visibility.mjs';
import {preview} from './design.mjs'
import {imageDimensions} from './image-dimensions.mjs'

const initial={
 title:'Meble, z którymi',accent:'dobrze się mieszka.',
 description:'Projektujemy i wykonujemy meble na wymiar, dopasowane do Twojego wnętrza i codziennych potrzeb.',
 seconds:8,auto:false,start:0,version:'',
 slides:[1,2,3].map(demo=>({demo,crop:[70,50,100,42,50,100]}))
}
const keyPattern=/^[a-f0-9-]{36}$/
const active="SELECT json_extract(config,'$.hero') AS value FROM site_settings WHERE id=1"
const slot="SELECT photo FROM page_covers WHERE slot='home'"
const invalid=message=>{throw new RangeError(message)}
async function resolve(db,state,hideDemo=false){
 const ids=state.slides.filter(s=>s.id).map(s=>s.id)
 const photos=ids.length?(await db.prepare("SELECT id,alt,filename,slug,substr((SELECT data FROM photo_bytes WHERE photo_bytes.filename=public_photos.filename),1,32768) AS header FROM public_photos WHERE id IN (SELECT value FROM json_each(?))"+(hideDemo?' AND '+visiblePhoto():'')).bind(JSON.stringify(ids)).all()).results:[]
 const legacy=state.slides.filter(s=>s.file&&(!s.dimensions||!s.mobileDimensions)).flatMap(s=>['hero/'+s.file,'hero/'+s.file+'.mobile'])
 const headers=legacy.length?(await db.prepare('SELECT filename,substr(data,1,32768) AS header FROM photo_bytes WHERE filename IN (SELECT value FROM json_each(?))').bind(JSON.stringify(legacy)).all()).results:[]
 const sizeOf=name=>imageDimensions(headers.find(h=>h.filename===name)?.header)
 const slides=[]
 for(const s of state.slides){
  if(s.demo)slides.push({...s,src:'/design/'+s.demo+'-1200.webp'})
  else if(s.file){
   const src='/hero-image/'+s.file
   slides.push({...s,src,thumb:src+'?small=1',mobile:src+'?mobile=1',dimensions:s.dimensions||sizeOf('hero/'+s.file),mobileDimensions:s.mobileDimensions||sizeOf('hero/'+s.file+'.mobile')})
  }else if(s.pending){
   const src='/hero-preview/'+s.pending
   slides.push({...s,src,thumb:src})
  }else{
   const row=photos.find(x=>x.id===s.id)
   if(row){
    const src='/images/'+row.filename
    slides.push({...s,src,thumb:src+'?size=small',alt:row.alt,slug:row.slug,dimensions:imageDimensions(row.header)})
   }
  }
 }
 const first=state.slides[state.start]
 const start=Math.max(0,slides.findIndex(s=>first.id?s.id===first.id:first.demo?s.demo===first.demo:first.file?s.file===first.file:s.pending===first.pending))
 return {...state,start,slides:slides.length?slides:initial.slides.map(s=>({...s,src:'/design/'+s.demo+'-1200.webp'})),coverSlug:slides[start]?.slug}
}
export async function readHero(db,hideDemo=false){
 const [saved,cover]=await Promise.all([db.prepare(active).first(),db.prepare(slot).first()])
 const state=saved?.value?JSON.parse(saved.value):structuredClone(initial)
 const files=state.slides.filter(s=>s.file).map(s=>s.file)
 if(cover){
  const valid=await db.prepare('SELECT id FROM public_photos WHERE id=? AND project IS NOT NULL'+(hideDemo?' AND '+visiblePhoto():'')).bind(cover.photo).first()
  if(valid){
   const existing=state.slides.find(s=>s.id===valid.id)
   state.slides=[existing||{id:valid.id,crop:[50,50,100,50,50,100]},...state.slides.filter(s=>s!==existing)].slice(0,3)
   state.start=0
  }
 }
 return {...await resolve(db,state,hideDemo),files,cover:cover?.photo||0}
}
export async function heroImage(db,id,ext,head){
 if(!keyPattern.test(id))return new Response(null,{status:404})
 const row=await db.prepare("SELECT data FROM photo_bytes WHERE filename=? AND EXISTS(SELECT 1 FROM site_settings,json_each(config,'$.hero.slides') s WHERE site_settings.id=1 AND json_extract(s.value,'$.file')=?)").bind('hero/'+id+ext,id).first()
 if(!row)return new Response(null,{status:404})
 return new Response(head?null:new Uint8Array(row.data),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store'}})
}
function validate(input,current){
 const text=(s,n,optional=false)=>{
  if(typeof s!=='string'||s.trim().length>n||(!optional&&!s.trim()))invalid('Sprawdź długość tekstów i opisy zdjęć.')
  return s.trim()
 }
 if(!Array.isArray(input?.slides)||!input.slides.length||input.slides.length>3||!Number.isInteger(input.start)||!input.slides[input.start])invalid('Wybierz od jednego do trzech ujęć i kadr początkowy.')
 if(!Number.isInteger(input.seconds)||input.seconds<5||input.seconds>60||typeof input.auto!=='boolean')invalid('Wybierz czas od 5 do 60 sekund.')
 const seen=new Set()
 const slides=input.slides.map(s=>{
  if(!Array.isArray(s?.crop)||s.crop.length!==6||!s.crop.every((x,i)=>Number.isInteger(x)&&(i%3===2?x>=100&&x<=200:x>=0&&x<=100)))invalid('Sprawdź kadrowanie.')
  const crop=s.crop
  let row
  if([1,2,3].includes(s.demo))row={demo:s.demo,crop}
  else if(Number.isSafeInteger(s.id)&&s.id>0)row={id:s.id,crop}
  else if(current.files.includes(s.file)){
   const saved=current.slides.find(x=>x.file===s.file)
   row={file:s.file,alt:text(s.alt,150),crop,dimensions:saved?.dimensions||undefined,mobileDimensions:saved?.mobileDimensions||undefined}
  }
  else if(typeof s.pending==='string'&&keyPattern.test(s.pending))row={pending:s.pending,alt:text(s.alt,150),crop}
  else invalid('Wybierz ponownie dostępne zdjęcie.')
  const key=Object.keys(row)[0]+Object.values(row)[0]
  if(seen.has(key))invalid('To zdjęcie jest już na liście.')
  seen.add(key)
  return row
 })
 return {title:text(input.title,42),accent:text(input.accent,42,true),description:text(input.description,180,true),auto:input.auto,seconds:input.seconds,start:input.start,slides,version:crypto.randomUUID()}
}
export async function editHero(req,db,imageType,production=false){
 const current=await readHero(db,production)
 if(req.method==='GET')return Response.json({...current,files:undefined,defaults:initial})
 const size=Number(req.headers.get('Content-Length'))
 if(!size||size>3200000)return Response.json({error:'Zbyt duża partia zdjęć.'},{status:413})
 let form,input
 try{form=await req.formData();input=JSON.parse(form.get('state'))}
 catch{return Response.json({error:'Sprawdź dane prezentacji.'},{status:400})}
 const conflict=()=>Response.json({error:'W innym oknie zmieniono prezentację. Wczytaj zapisaną wersję.'},{status:409})
 if(input?.version!==current.version||input.cover!==current.cover)return conflict()
 try{
  const state=validate(input,current)
  const resolved=await resolve(db,state,production)
  if(resolved.slides.length!==state.slides.length||state.slides.some(s=>s.id&&!resolved.slides.some(x=>x.id===s.id)))invalid('Jedno ze zdjęć nie jest już publiczne.')
  if(req.method==='POST')return Response.json({html:preview(resolved,production)})
  const files=[]
  for(const s of state.slides)if(s.pending){
   const id=crypto.randomUUID()
   for(const ext of ['','.small','.mobile']){
    const f=form.get(s.pending+ext)
    if(!f?.size||f.size>(ext==='.small'?48000:ext==='.mobile'?220000:750000)||f.type!=='image/jpeg')invalid('Nieprawidłowy plik zdjęcia.')
    const bytes=await f.arrayBuffer()
    if(imageType(bytes)?.[0]!=='image/jpeg'||new DataView(bytes).getUint16(bytes.byteLength-2)!==0xffd9)invalid('Nieprawidłowy obraz JPEG.')
    if(!ext)s.dimensions=imageDimensions(bytes)||undefined
    if(ext==='.mobile')s.mobileDimensions=imageDimensions(bytes)||undefined
    files.push(['hero/'+id+ext,bytes])
   }
   delete s.pending
   s.file=id
  }
  // One transaction. Only the writer holding the new version may attach bytes or retire a shortcut.
  const owner="EXISTS(SELECT 1 FROM site_settings WHERE id=1 AND json_extract(config,'$.hero.version')=?)"
  const change=db.prepare(`INSERT INTO site_settings(id,revision,config)
    SELECT 1,0,json_object('hero',json(?)) WHERE coalesce((${slot}),0)=?
    AND NOT EXISTS(SELECT 1 FROM json_each(?) i WHERE NOT EXISTS(SELECT 1 FROM public_photos WHERE id=i.value))
    AND (?='' OR EXISTS(SELECT 1 FROM site_settings WHERE id=1))
    ON CONFLICT(id) DO UPDATE SET config=json_set(config,'$.hero',json_extract(excluded.config,'$.hero'))
    WHERE coalesce(json_extract(config,'$.hero.version'),'')=? RETURNING id`).bind(JSON.stringify(state),current.cover,JSON.stringify(state.slides.filter(s=>s.id).map(s=>s.id)),current.version,current.version)
  const result=await db.batch([change,...files.map(([name,data])=>db.prepare('INSERT INTO photo_bytes SELECT ?,? WHERE '+owner).bind(name,data,state.version)),
    db.prepare("DELETE FROM page_covers WHERE slot='home' AND "+owner).bind(state.version)])
  if(!result[0].results.length)return conflict()
  return Response.json({ok:true})
 }catch(e){
  if(e instanceof RangeError)return Response.json({error:e.message},{status:400})
  throw e
 }
}
