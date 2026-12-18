(()=>{
 const root=document.querySelector('.of-demo')
 if(!root)return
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
 const scene=root.querySelector('.of-tour,.of-frame')
 const play=root.querySelector('[data-of-play]'),lead=root.querySelector('.of-lead')
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 let timer,visible=false,hover=false,playing=!!play&&!motion.matches
 function refresh(){
  if(!play)return
  clearTimeout(timer)
  const blocked=scene.contains(document.activeElement)&&document.activeElement!==play
  const active=playing&&visible&&!hover&&!blocked&&!document.hidden
  const label=playing?'Zatrzymaj automatyczną zmianę kategorii':'Włącz automatyczną zmianę kategorii'
  play.dataset.playing=String(playing);play.setAttribute('aria-label',label);play.title=label
  lead.setAttribute('aria-live',active?'off':'polite')
  if(active)timer=setTimeout(()=>{show(current+1);refresh()},Number(play.dataset.seconds)*1000)
 }
 function manual(i){playing=false;refresh();show(i)}
 if(play){
  play.hidden=false
  play.onclick=()=>{playing=!playing;refresh()}
  lead.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;refresh()}})
  lead.addEventListener('pointerleave',()=>{hover=false;refresh()})
  scene.addEventListener('focusin',refresh)
  scene.addEventListener('focusout',()=>queueMicrotask(refresh))
  document.addEventListener('visibilitychange',refresh)
  motion.addEventListener('change',e=>{if(e.matches)playing=false;refresh()})
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting&&entry.intersectionRatio>=.35;refresh()},{threshold:.35}).observe(scene)
  refresh()
 }
 buttons.forEach((b,i)=>{
  b.onclick=()=>manual(i)
  if(caption){
   b.onfocus=()=>show(i)
   b.parentElement.onpointerenter=e=>{if(e.pointerType==='mouse')show(i)}
  }
  b.onkeydown=e=>{
   const next={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-1,ArrowDown:i+1,Home:0,End:buttons.length-1}[e.key]
   if(next===undefined)return
   e.preventDefault()
   manual(next)
   buttons[current].focus({preventScroll:true})
  }
 })
 root.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>manual(current+Number(b.dataset.move)))
 let start
 scene.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true})
 scene.addEventListener('touchend',e=>{
  if(!start)return
  const dx=start.clientX-e.changedTouches[0].clientX,dy=start.clientY-e.changedTouches[0].clientY
  if(Math.abs(dx)>Math.max(45,Math.abs(dy)*1.5))manual(current+Math.sign(dx))
  start=null
 },{passive:true})
})()
