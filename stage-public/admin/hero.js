'use strict';
(()=>{
 const editor=q('#hero-editor'),form=q('#hero-form'),list=q('#hero-list'),message=q('#hero-status')
 const read=q('#hero-read'),file=q('#hero-file'),library=q('#hero-library'),choices=q('#hero-choices')
 const modal=q('#hero-modal'),frame=q('iframe',modal),endpoint='/api/admin/hero'
 const uploads=new Map()
 let model,defaults,dirty=false,working=false,next,gallery
 const mark=()=>{dirty=true;message.textContent='Niezapisane zmiany.'}
 const task=async fn=>{
  if(working)return
  working=true
  form.inert=true
  read.disabled=true
  message.textContent='Chwileczkę…'
  try{await fn()}catch(err){message.textContent=err.message||'Nie udało się wykonać operacji.'}
  finally{form.inert=false;read.disabled=false;working=false}
 }
 function release(id){
  const entry=uploads.get(id)
  if(entry){URL.revokeObjectURL(entry.src);uploads.delete(id)}
 }
 function fill(data){
  for(const key of uploads.keys())release(key)
  model=data
  for(const name of ['title','accent','description','seconds'])form.elements[name].value=data[name]
  form.elements.auto.checked=data.auto
  choices.hidden=true
  form.hidden=false
  render()
 }
 async function load(){
  const data=await api(endpoint)
  defaults=data.defaults
  fill(data)
  dirty=false
  message.textContent=''
 }
 editor.ontoggle=()=>{if(editor.open&&!model)task(load)}
 read.onclick=()=>{if(!dirty||confirm('Porzucić niezapisane zmiany?'))task(load)}
 form.oninput=mark
 q('#hero-reset').onclick=()=>{
  if(!confirm('Przywrócić w edytorze domyślne zdjęcia i tekst wariantu 03?'))return
  fill({...structuredClone(defaults),version:model.version,cover:model.cover})
  mark()
 }
 function action(label,fn){
  const b=button(label,'secondary')
  b.onclick=fn
  return b
 }
 function render(){
  list.replaceChildren()
  const slides=model.slides
  file.disabled=library.disabled=slides.length>=3
  form.elements.auto.disabled=slides.length<2
  if(file.disabled)choices.hidden=true
  slides.forEach((s,i)=>{
   const isInsp=!!s.demo||/^zdjęcie przykładowe:/i.test(s.alt||'');
   const card=el('fieldset'),heading=el('legend','Kadr '+(i+1)+(model.start===i?' · początkowy':'')+(s.demo?' · Inspiracja AI':isInsp?' · Inspiracja':''))
   const img=new Image()
   img.alt=s.alt||'Inspiracja AI '+s.demo
   img.src=s.src||'/design/'+s.demo+'-1200.webp'
   const options=el('div','','actions')
   function move(to){
    const first=slides[model.start]
    slides.splice(i,1)
    slides.splice(to,0,s)
    model.start=slides.indexOf(first)
    mark();render()
   }
   if(i!==model.start)options.append(action('Ustaw jako początkowy',()=>{model.start=i;mark();render()}))
   if(i)options.append(action('Wcześniej',()=>move(i-1)))
   if(i<slides.length-1)options.append(action('Później',()=>move(i+1)))
   options.append(action('Usuń z pokazu',()=>{
    const first=slides[model.start]
    slides.splice(i,1)
    release(s.pending)
    model.start=Math.max(0,slides.indexOf(first))
    mark();render()
   }))
   card.append(heading,img,options)
   if(s.pending||s.file){
    const label=el('label','Opis zdjęcia dla czytników ekranu'),alt=el('input')
    alt.required=true;alt.maxLength=150;alt.value=s.alt
    alt.oninput=()=>s.alt=alt.value
    label.append(alt);card.append(label)
   }
   const crop=el('details')
   crop.append(el('summary','Kadrowanie'))
   for(const offset of [0,3]){
    const group=el('div','','hero-crop'),sample=img.cloneNode()
    const title=offset?'Telefon':'Komputer'
    group.append(el('strong',title))
    if(offset&&s.demo)sample.src='/design/'+s.demo+'-800.webp'
    const update=()=>{
     const pos=s.crop[offset]+'% '+s.crop[offset+1]+'%'
     sample.style.objectPosition=sample.style.transformOrigin=pos
     sample.style.transform='scale('+s.crop[offset+2]/100+')'
    }
    const mask=el('div')
    mask.append(sample);group.append(mask)
    for(const [j,label] of ['Poziomo','Pionowo','Powiększenie'].entries()){
     const field=el('label',label),range=el('input')
     range.type='range';range.min=j===2?100:0;range.max=j===2?200:100
     range.value=s.crop[offset+j];range.setAttribute('aria-label',title+' · '+label)
     range.oninput=()=>{s.crop[offset+j]=Number(range.value);update()}
     field.append(range);group.append(field)
    }
    update();crop.append(group)
   }
   card.append(crop);list.append(card)
  })
 }
 function add(row){
  if(model.slides.length>=3)throw Error('Usuń jedno ujęcie przed dodaniem następnego.')
  model.slides.push({...row,crop:[50,50,100,50,50,100]})
  render();mark()
 }
 async function page(cursor){
  if(!cursor)gallery=await api('/api/gallery')
  const data=gallery
  if(!cursor)q('div',choices).replaceChildren()
  for(const row of data.slice(cursor,cursor+18)){
   const insp=/^zdjęcie przykładowe:/i.test(row.alt||'');
   const b=action('',()=>{
    if(model.slides.some(x=>x.id===row.id)){message.textContent='To zdjęcie jest już na liście.';return}
    add({id:row.id,alt:row.alt,src:row.src})
   })
   if(insp){b.classList.add('is-inspiration');b.setAttribute('aria-label','Inspiracja: '+row.alt.replace(/^zdjęcie przykładowe:\s*/i,''))}
   const img=new Image()
   img.src=row.src+'?size=small';img.alt=row.alt||'Zdjęcie '+row.id
   b.append(img)
   if(insp)b.append(el('span','Inspiracja','picker-badge'))
   q('div',choices).append(b)
  }
  next=cursor+18
  choices.lastElementChild.hidden=next>=data.length
  choices.hidden=false
  message.textContent=data.length?'Wybierz zdjęcie.':'Brak publicznych zdjęć w galerii.'
 }
 library.onclick=()=>{if(!choices.hidden){choices.hidden=true;return}task(()=>page(0))}
 choices.lastElementChild.onclick=()=>task(()=>page(next))
 file.onchange=()=>task(async()=>{
  const files=[...file.files]
  file.value=''
  if(files.length>3-model.slides.length)throw Error('W pokazie mieszczą się trzy zdjęcia. Usuń ujęcie albo wybierz mniej plików.')
  for(const f of files){
   if(f.size>30000000)throw Error('Wybierz zdjęcie do 30 MB.')
   const blob=await compressed(f)
   const src=URL.createObjectURL(blob)
   try{
    const img=new Image()
    img.src=src;await img.decode()
    const c=document.createElement('canvas')
    c.width=160;c.height=100
    const ratio=Math.max(c.width/img.width,c.height/img.height)
    c.getContext('2d').drawImage(img,(160-img.width*ratio)/2,(100-img.height*ratio)/2,img.width*ratio,img.height*ratio)
    const small=await new Promise(r=>c.toBlob(r,'image/jpeg',.8))
    if(!small)throw Error('Nie udało się przygotować miniatury.')
    let mobile
    for(let k=0;k<5;k++){
     const scale=Math.min(1,960*.8**k/Math.max(img.width,img.height))
     c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale))
     c.getContext('2d').drawImage(img,0,0,c.width,c.height)
     mobile=await new Promise(r=>c.toBlob(r,'image/jpeg',.84))
     if(mobile&&mobile.size<=220000)break
    }
    if(!mobile||mobile.size>220000)throw Error('Nie udało się przygotować wersji mobilnej.')
    const pending=crypto.randomUUID()
    uploads.set(pending,{src,blob,small,mobile})
    add({pending,src,alt:''})
   }catch(e){URL.revokeObjectURL(src);throw e}
  }
 })
 function payload(save){
  if(!model.slides.length)throw Error('Wybierz co najmniej jedno zdjęcie.')
  const state={version:model.version,cover:model.cover,start:model.start,slides:model.slides.map(({src,thumb,slug,...s})=>s)}
  for(const name of ['title','accent','description'])state[name]=form.elements[name].value
  state.seconds=Number(form.elements.seconds.value)
  state.auto=form.elements.auto.checked&&state.slides.length>1
  const body=new FormData()
  body.set('state',JSON.stringify(state))
  if(save)for(const [id,v] of uploads){
   body.set(id,v.blob,'hero.jpg');body.set(id+'.small',v.small,'thumb.jpg');body.set(id+'.mobile',v.mobile,'mobile.jpg')
  }
  return body
 }
 form.onsubmit=e=>{
  e.preventDefault()
  task(async()=>{
   await api(endpoint,{method:'PUT',body:payload(true)})
   try{await load();message.textContent='Zapisano pierwszy ekran. Zmiany są widoczne na stronie.'}
   catch{message.textContent='Zapisano. Wczytaj ponownie ustawienia przed kolejną zmianą.'}
  })
 }
 function preview(width,height){
  if(!form.reportValidity())return
  task(async()=>{
   const result=await api(endpoint,{method:'POST',body:payload(false)})
   frame.srcdoc=result.html.replace(/\/hero-preview\/([a-f0-9-]{36})/g,(_,id)=>uploads.get(id)?.src||'')
   frame.width=width;frame.height=height
   modal.showModal()
   scale()
   message.textContent=dirty?'Niezapisane zmiany.':''
  })
 }
 function scale(){
  if(!modal.open)return
  const factor=Math.min(1,(innerWidth-44)/frame.width,(innerHeight-115)/frame.height)
  frame.style.transform='scale('+factor+')'
  frame.parentElement.style.width=frame.width*factor+'px'
  frame.parentElement.style.height=frame.height*factor+'px'
 }
 frame.onload=()=>frame.contentDocument?.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()})
 window.addEventListener('resize',scale)
 q('#hero-phone').onclick=()=>preview(393,852)
 q('#hero-desktop').onclick=()=>preview(1366,768)
 q('button',modal).onclick=()=>modal.close()
 modal.onclose=()=>frame.removeAttribute('srcdoc')
})()
