(()=>{
 const editor=q('#material-editor'),form=q('#material-form'),status=q('#mt-status')
 const scene=q('#mt-preview'),photo=q('img',scene),pins=[...scene.querySelectorAll('button')]
 const fields=q('#mt-fields'),grid=q('#mt-images'),endpoint='/api/admin/materials'
 let model,base,active=0,loading=false
 const dirty=()=>{status.textContent='Niezapisane zmiany.'}
 function place(){
  pins.forEach((pin,i)=>{
   const p=model.points[i]
   pin.style.left=p.x+'%'
   pin.style.top=p.y+'%'
   pin.setAttribute('aria-pressed',String(i===active))
  })
 }
 function select(i){
  active=i
  place()
  fields.replaceChildren()
  const point=model.points[i]
  for(const [key,title,limit] of [['name','Nazwa',38],['text','Opis',260],['x','Poziomo'],['y','Pionowo']]){
   const label=el('label',title+' · punkt '+(i+1))
   const input=el(key==='text'?'textarea':'input')
   if(limit){input.maxLength=limit;input.required=true}
   else{input.type='range';input.min=key==='x'?9:14;input.max=100-input.min}
   input.value=point[key]
   input.oninput=()=>{point[key]=limit?input.value:input.valueAsNumber;place();dirty()}
   label.append(input);fields.append(label)
  }
 }
 function show(src){
  photo.src=src||'/design/1-1600.webp'
  grid.hidden=true
  select(0)
 }
 pins.forEach((pin,i)=>pin.onclick=()=>select(i))
 photo.onclick=e=>{
  const r=photo.getBoundingClientRect()
  const axis=(v,min)=>Math.max(min,Math.min(100-min,Math.round(v*100)))
  const p=model.points[active]
  p.x=axis((e.clientX-r.left)/r.width,9)
  p.y=axis((e.clientY-r.top)/r.height,14)
  select(active);dirty()
 }
 editor.ontoggle=async()=>{
  if(!editor.open||model||loading)return
  loading=true
  try{
   const data=await api(endpoint)
   model=data.model;base=data.base
   show(model.src)
   q('fieldset',form).disabled=false
   status.textContent=model.unavailable?'Zdjęcie niedostępne. Pokazujemy wzór 03.':''
  }catch(e){status.textContent=e.message}finally{loading=false}
 }
 q('#mt-reset').onclick=()=>{
  model={...structuredClone(base),version:model.version}
  show();dirty()
 }
 q('#mt-gallery').onclick=async e=>{
  if(!grid.hidden){grid.hidden=true;return}
  const b=e.currentTarget;b.disabled=true
  try{
   const rows=await api('/api/gallery')
   grid.replaceChildren()
   for(const row of rows){
    const insp=/^zdjęcie przykładowe:/i.test(row.alt||'');
    const btn=button('','secondary'),img=new Image()
    if(insp){btn.classList.add('is-inspiration');btn.setAttribute('aria-label','Inspiracja: '+row.alt.replace(/^zdjęcie przykładowe:\s*/i,''))}
    img.loading='lazy';img.src=row.src+'?size=small';img.alt=row.alt||'Zdjęcie '+row.id
    btn.append(img)
    if(insp)btn.append(el('span','Inspiracja','picker-badge'))
    btn.onclick=()=>{model.id=row.id;show(row.src);dirty()}
    grid.append(btn)
   }
   if(!rows.length)grid.append(el('p','Brak zdjęć. Dodaj publiczne zdjęcie w Realizacjach.'))
   grid.hidden=false
  }catch(err){status.textContent=err.message}finally{b.disabled=false}
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  const group=q('fieldset',form)
  if(group.disabled)return
  if(!photo.naturalWidth){status.textContent='Poczekaj na zdjęcie lub wybierz inne.';return}
  group.disabled=true;status.textContent='Zapisywanie…'
  try{
   const {id,points,version}=model
   const result=await send(endpoint,'PUT',{id,points,version})
   model=result.model;select(active)
   status.textContent='Zapisano materiały i detale. Odśwież stronę główną.'
  }catch(err){status.textContent=err.message}finally{group.disabled=false}
 }
})()
