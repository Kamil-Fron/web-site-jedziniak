(()=>{
 const root=document.querySelector('.of-demo')
 const buttons=[...root.querySelectorAll('[data-select]')]
 if(!buttons.length)return
 const layers=root.querySelectorAll('.of-layer')
 const slides=root.querySelectorAll('[data-slide]')
 const caption=root.querySelector('.of-frame p')
 let current=0
 function show(i){
  current=(i+buttons.length)%buttons.length
  buttons.forEach((b,j)=>{
   const on=j===current
   b.setAttribute('aria-pressed',String(on))
   layers[j].dataset.on=on
   if(slides[j])slides[j].hidden=!on
  })
  if(slides.length)root.querySelector('[data-credit]').textContent=layers[current].querySelector('img').getAttribute('src').startsWith('/images/')?'':'Przykładowe aranżacje'
  if(caption)caption.textContent=buttons[current].dataset.caption
 }
 buttons.forEach((b,i)=>{
  b.onclick=()=>show(i)
  if(caption){
   b.onfocus=()=>show(i)
   b.parentElement.onpointerenter=e=>{if(e.pointerType==='mouse')show(i)}
  }
  b.onkeydown=e=>{
   const next={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-1,ArrowDown:i+1,Home:0,End:buttons.length-1}[e.key]
   if(next===undefined)return
   e.preventDefault()
   show(next)
   buttons[current].focus({preventScroll:true})
  }
 })
 root.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>show(current+Number(b.dataset.move)))
 const scene=root.querySelector('.of-tour,.of-frame')
 let start
 scene.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true})
 scene.addEventListener('touchend',e=>{
  if(!start)return
  const dx=start.clientX-e.changedTouches[0].clientX,dy=start.clientY-e.changedTouches[0].clientY
  if(Math.abs(dx)>Math.max(45,Math.abs(dy)*1.5))show(current+Math.sign(dx))
  start=null
 },{passive:true})
})()
