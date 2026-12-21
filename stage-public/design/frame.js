window.vikiFrame=(dlg,photos,show)=>{
 const q=s=>dlg.querySelector(s)
 const frame=q('.v-frame'),img=q('img'),controls=q('.studio-lightbox-controls')
 const stage=document.createElement('div')
 stage.className='ff-stage'
 stage.innerHTML='<div class="ff-top"></div><div class="ff-bottom"><div class="ff-copy"><small></small><div class="ff-title"></div></div></div>'
 dlg.classList.add('ff')
 dlg.prepend(stage)
 const top=q('.ff-top'),bottom=q('.ff-bottom')
 const count=q('.project-photo-count,.v-caption')
 top.append(count)
 const prev=q('[data-prev]'),next=q('[data-next]')
 stage.replaceChildren(top,prev,frame,next,bottom,q('[role=status]'))
 const close=q('[data-close]')
 close.setAttribute('aria-label','Zamknij')
 close.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 4L20 20M20 4L4 20"/></svg>'
 let strip=q('.v-strip')
 if(photos){
  strip=document.createElement('div')
  strip.className='v-strip'
  if(photos.length>1)photos.forEach((a,j)=>{
   const b=document.createElement('button'),thumb=new Image()
   thumb.src=a.href+'?size=small';thumb.alt='';thumb.loading='lazy'
   b.type='button';b.setAttribute('aria-label','Zdjęcie '+(j+1))
   b.onclick=()=>show(j)
   b.append(thumb);strip.append(b)
  })
  const zoom=document.createElement('button')
  zoom.type='button';zoom.dataset.zoom=''
  top.append(zoom)
 }else{
  top.append(q('[data-full]'),q('[data-zoom]'))
  const more=document.createElement('button')
  more.type='button';more.className='ff-more';more.textContent='Więcej opcji ↓'
  more.onclick=()=>{
   const first=q('.v-extra button,.v-extra a')
   if(first){first.focus({preventScroll:true});first.scrollIntoView({block:'center',behavior:'instant'})}
  }
  q('.ff-copy').append(more)
  const back=document.createElement('button')
  back.type='button';back.className='ff-back';back.textContent='Wróć do zdjęcia ↑'
  back.onclick=()=>{dlg.scrollTop=0;more.focus({preventScroll:true})}
  q('.v-photo-options').append(back)
 }
 const zoom=q('[data-zoom]')
 const full=q('[data-full]')
 const icon=path=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
 const syncZoom=()=>{
  const enlarged=frame.classList.contains('zoom')
  const label=enlarged?'Pomniejsz':'Powiększ'
  zoom.title=label;zoom.setAttribute('aria-label',label)
  zoom.innerHTML=icon('M19 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0m-2 6 6 6M7.5 10h7'+(enlarged?'':'M11 6.5v7'))
 }
 function toggleZoom(event){
  const area=frame.getBoundingClientRect()
  const x=event?event.clientX-area.left:area.width/2
  const y=event?event.clientY-area.top:area.height/2
  if(frame.classList.toggle('zoom')){
   // Keep the selected detail under the pointer. The toolbar zooms around the centre.
   frame.scrollLeft=x
   frame.scrollTop=y
  }else frame.scrollLeft=frame.scrollTop=0
  syncZoom()
 }
 zoom.onclick=()=>toggleZoom()
 if(full)full.hidden=!document.fullscreenEnabled
 top.append(close)
 controls.remove()
 bottom.append(strip)
 const primary=q('.v-primary')
 if(primary)bottom.append(primary)
 img.onclick=toggleZoom
 return (pos,total,title,label,href)=>{
  frame.classList.remove('zoom')
  frame.scrollTop=frame.scrollLeft=0
  syncZoom()
  count.textContent=(pos+1)+' z '+total
  const heading=q('.ff-title')
  const [first,...rest]=title.trim().split(/\s+/)
  const italic=document.createElement('i')
  italic.textContent=rest.join(' ')
  if(href){
   const link=document.createElement('a')
   link.href=href;link.append(first+' ',italic)
   link.setAttribute('aria-label','Strona realizacji: '+title)
   const focused=heading.contains(document.activeElement)
   heading.replaceChildren(link)
   if(focused)link.focus({preventScroll:true})
  }else heading.replaceChildren(first+' ',italic)
  heading.title=title
  q('.ff-copy small').textContent=label||'Realizacje'
  strip.hidden=prev.hidden=next.hidden=total<2
  if(photos){
   strip.querySelector('[aria-current]')?.removeAttribute('aria-current')
   strip.children[pos]?.setAttribute('aria-current','true')
  }
  requestAnimationFrame(()=>{
   const active=strip.children[pos]
   if(active)strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
  })
 }
}

// A new image node prevents the browser painting the previous resource during a slow load.
window.vikiLoadPhoto=(frame,url,alt,points,state,retry)=>{
 const img=new Image()
 img.alt=alt
 img.onclick=frame.querySelector('img')?.onclick
 frame.clearPins?.()
 frame.replaceChildren(img)
 state.textContent='Ładowanie zdjęcia…'
 img.onload=()=>{
  if(img.parentNode!==frame)return
  state.textContent=''
  window.vikiPins(frame,img,points)
 }
 img.onerror=()=>{
  if(img.parentNode!==frame)return
  img.style.visibility='hidden'
  const button=document.createElement('button')
  button.textContent='Nie udało się wczytać zdjęcia. Spróbuj ponownie'
  button.onclick=retry
  state.replaceChildren(button)
 }
 img.src=url
}
window.vikiPins=(host,img,points)=>{
 if(!points?.length)return
 const layer=document.createElement('div'),note=document.createElement('div')
 layer.className='photo-pins'
 note.className='photo-bubble'
 note.hidden=true
 note.setAttribute('aria-live','polite')
 host.append(layer)
 let pinned=-1,active=-1
 function show(i){
  active=i
  pins.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===pinned)))
  note.hidden=i<0
  if(i<0)return
  if(note.textContent!==points[i].label)note.textContent=points[i].label
  const b=pins[i],x=b.offsetLeft,y=b.offsetTop
  const sx=host.scrollLeft,sy=host.scrollTop
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
  const left=clamp(x-note.offsetWidth/2,sx+4,sx+host.clientWidth-note.offsetWidth-4)
  const above=y-26-note.offsetHeight,below=above<sy+4
  note.classList.toggle('below',below)
  note.style.left=left+'px'
  note.style.setProperty('--tip',clamp(x-left,12,note.offsetWidth-12)+'px')
  note.style.top=clamp(below?y+26:above,sy+4,sy+host.clientHeight-note.offsetHeight-4)+'px'
 }
 const pins=points.map(({label},i)=>{
  const b=document.createElement('button')
  b.type='button'
  b.textContent='+'
  b.setAttribute('aria-label','Detal '+(i+1)+': '+label)
  b.onpointerenter=e=>{if(e.pointerType==='mouse')show(i)}
  b.onfocus=()=>{if(b.matches(':focus-visible'))show(i)}
  b.onblur=()=>show(pinned)
  b.onclick=()=>show(pinned=pinned===i?-1:i)
  layer.append(b)
  return b
 })
 layer.append(note)
 function layout(){
  if(!layer.isConnected){observer.disconnect();return}
  if(!img.naturalWidth||!img.width)return
  const scale=Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight)
  const w=scale*img.naturalWidth,h=scale*img.naturalHeight
  pins.forEach((b,i)=>{
   const {x,y}=points[i]
   b.style.left=Math.max(21,Math.min(img.clientWidth-21,img.clientWidth/2+w*(x/100-.5)))+'px'
   b.style.top=Math.max(21,Math.min(img.clientHeight-21,img.clientHeight/2+h*(y/100-.5)))+'px'
  })
  show(active)
 }
 const observer=new ResizeObserver(layout)
 observer.observe(img)
 img.addEventListener('load',layout,{once:true})
 // Keep the text available while crossing the gap and while tab focus stays on a pin.
 const onScroll=()=>{
  if(active<0)return
  const b=pins[active],x=b.offsetLeft-host.scrollLeft,y=b.offsetTop-host.scrollTop
  if(x<0||y<0||x>host.clientWidth||y>host.clientHeight)show(pinned=-1)
  else show(active)
 }
 host.addEventListener('scroll',onScroll)
 host.onpointerleave=e=>{
  if(e.pointerType!=='mouse')return
  const focused=pins.findIndex(b=>b.matches(':focus-visible'))
  show(focused>=0&&active>=0?focused:pinned)
 }
 const scope=host.closest('dialog')||document
 const escape=e=>{
  if(e.key==='Escape'&&active>=0&&(scope!==document||!document.querySelector('dialog[open]'))){e.stopPropagation();e.preventDefault();show(pinned=-1)}
 }
 const dismiss=e=>{
  if(active>=0&&!layer.contains(e.target)){e.preventDefault();e.stopPropagation();show(pinned=-1)}
 }
 scope.addEventListener('keydown',escape,true)
 host.addEventListener('click',dismiss,true)
 host.clearPins=()=>{
  observer.disconnect()
  host.removeEventListener('click',dismiss,true)
  host.removeEventListener('scroll',onScroll)
  scope.removeEventListener("keydown",escape,true)
  host.onpointerleave=host.onpointermove=null
 }
 layout()
}
