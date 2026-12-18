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
 stage.prepend(frame)
 stage.append(q('[data-prev]'),q('[data-next]'))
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
  zoom.onclick=()=>{zoom.textContent=frame.classList.toggle('zoom')?'Pomniejsz':'Powiększ'}
  top.append(zoom)
 }else{
  top.append(q('[data-full]'),q('[data-zoom]'))
  stage.append(q('[role=status]'))
  const more=document.createElement('button')
  more.className='ff-more';more.textContent='Opcje zdjęcia ↓'
  more.onclick=()=>{const a=q('.v-primary a');a.focus({preventScroll:true});dlg.scrollTop=stage.offsetHeight}
  q('.ff-copy').append(more)
 }
 top.append(close)
 controls.remove()
 bottom.append(strip)
 img.onclick=()=>q('[data-zoom]').click()
 return (pos,total,title,label)=>{
  frame.classList.remove('zoom')
  frame.scrollTop=frame.scrollLeft=0
  q('[data-zoom]').textContent='Powiększ'
  count.textContent=(pos+1)+' z '+total
  const heading=q('.ff-title')
  const [first,...rest]=title.trim().split(/\s+/)
  const italic=document.createElement('i')
  italic.textContent=rest.join(' ')
  heading.replaceChildren(first+' ',italic)
  heading.title=title
  q('.ff-copy small').textContent=label||'Realizacje'
  strip.hidden=total<2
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
