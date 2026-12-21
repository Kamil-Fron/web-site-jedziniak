(()=>{
 const nav=document.querySelector('.vm-nav'),menu=nav.querySelector('.vm-menu'),dialog=document.querySelector('#vm-dialog')
 const updateHeart=()=>{
  const heart=nav.querySelector('.vm-heart')
  if(!heart)return
  let ids=[]
  try{ids=Object.keys(JSON.parse(localStorage.getItem('viki.inspirations.1'))||{})}catch{}
  heart.classList.toggle('filled',ids.length>0)
  const available=ids.filter(id=>!window.vikiInspirations?.draft?.has(id)).length;
  heart.setAttribute('aria-label',available?'Moje inspiracje ('+available+')':'Moje inspiracje')
 }
 updateHeart()
 for(const event of ['storage','pageshow','viki-saved','viki-inquiry-inspirations'])addEventListener(event,updateHeart)
 const tone=()=>nav.classList.toggle('solid',scrollY>45)
 tone()
 addEventListener('scroll',tone,{passive:true})
 menu.onclick=()=>{
  dialog.showModal()
  menu.setAttribute('aria-expanded','true')
 }
 dialog.onclick=e=>{
  if(e.target.closest('button,a')||e.clientX<dialog.getBoundingClientRect().left)dialog.close()
 }
 dialog.onclose=()=>menu.setAttribute('aria-expanded','false')
 matchMedia('(min-width:1051px)').onchange=e=>{if(e.matches)dialog.close()}
 const revealPlan=()=>{
  const details=document.querySelector('#inquiry-details'),summary=details?.querySelector('summary');
  if(!summary)return;
  details.open=true;
  requestAnimationFrame(()=>{
   if(location.hash!=='#zaplanuj'||!details.open)return;
   summary.focus({preventScroll:true});
   summary.scrollIntoView({block:'center'});
  });
 };
 if(location.hash==='#zaplanuj')revealPlan();
 addEventListener('hashchange',()=>{if(location.hash==='#zaplanuj')revealPlan()});
 document.querySelectorAll('.vm-plan').forEach(link=>link.addEventListener('click',()=>{
  if(location.hash==='#zaplanuj')revealPlan();
 }));
 const hero=document.querySelector('.vm-hero'),art=hero?.querySelector('.vm-art')
 if(!hero)return
 const slides=[art.querySelector('picture'),...art.querySelector('template').content.children]
 const play=hero.querySelector('[data-play]'),thumbs=hero.querySelectorAll('[data-index]')
 const message=hero.querySelector('.vm-msg'),motion=matchMedia('(prefers-reduced-motion: reduce)')
 let index=Number(hero.dataset.start||0),loading=false,timer,visible=true,paused=motion.matches,hover=false
 if(index)slides.splice(index,0,slides.shift())
 function schedule(){
  clearTimeout(timer)
  if(!play)return
  hero.classList.toggle('paused',paused)
  play.setAttribute('aria-label',paused?'Włącz pokaz':'Zatrzymaj pokaz')
  if(!paused&&visible&&!document.hidden&&!hover&&!dialog.open&&!loading)timer=setTimeout(()=>move(index+1,false),Number(hero.dataset.delay||8)*1000)
 }
 function failed(){
  message.textContent='Nie udało się wczytać kadru. Wybierz inny.'
  paused=true
  schedule()
 }
 const first=slides[index].querySelector('img')
 first.onerror=()=>{first.hidden=true;failed()}
 if(first.complete&&!first.naturalWidth)first.onerror()
 async function move(to,manual=true){
  if(manual)paused=true
  schedule()
  const next=(to+slides.length)%slides.length
  if(slides.length===1||loading||next===index)return
  loading=true
  clearTimeout(timer)
  const target=slides[next].cloneNode(true)
  target.className=''
  target.hidden=false
  target.removeAttribute('aria-hidden')
  target.style.visibility='hidden'
  art.append(target)
  const img=target.querySelector('img')
  img.hidden=false
  try{
   await img.decode()
   const old=art.querySelector('picture')
   target.className='in'
   target.style.visibility=''
   old.setAttribute('aria-hidden','true')
   message.textContent=''
   index=next
   const link=hero.querySelector('.vm-origin')
   if(link){link.hidden=!target.dataset.slug;if(!link.hidden)link.href='/realizacje/'+target.dataset.slug}
   const badge=hero.querySelector('.vm-badge')
   if(badge){
    const kind=target.dataset.kind||'work',prod=hero.dataset.mode==='prod'
    badge.textContent=prod?(kind==='ai'?'Inspiracje AI':kind==='inspiration'?'Inspiracja':''):(kind==='ai'?'TEST · Inspiracje AI':kind==='inspiration'?'TEST · Inspiracja':'Wersja testowa')
   }
   const counter=hero.querySelector('.vm-counter b')
   if(counter)counter.textContent='0'+(index+1)
   hero.style.setProperty('--step',(index+1)*100/3+'%')
   thumbs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
   await Promise.allSettled(target.getAnimations().map(a=>a.finished))
   old.remove()
  }catch{target.remove();failed()}
  finally{loading=false;schedule()}
 }
 hero.querySelector('[data-next]')?.addEventListener('click',()=>move(index+1))
 hero.querySelector('[data-prev]')?.addEventListener('click',()=>move(index-1))
 thumbs.forEach((b,i)=>b.onclick=()=>move(i))
 if(play)play.onclick=()=>{paused=!paused;schedule()}
 hero.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault()
   move(index+(e.key==='ArrowRight'?1:-1))
  }
 }
 let start
 hero.addEventListener('touchstart',e=>{
  start=e.touches.length===1?e.touches[0]:null
  clearTimeout(timer)
 },{passive:true})
 hero.addEventListener('touchend',e=>{
  const end=e.changedTouches[0]
  if(start&&Math.abs(start.clientX-end.clientX)>Math.max(45,Math.abs(start.clientY-end.clientY)*1.4))move(index+(start.clientX>end.clientX?1:-1))
  start=null
  schedule()
 },{passive:true})
 hero.ontouchcancel=()=>{start=null;schedule()}
 const panel=hero.querySelector('.vm-control')
 panel.onmouseenter=()=>{hover=true;schedule()}
 panel.onmouseleave=()=>{hover=false;schedule()}
 hero.onfocusin=e=>{if(e.target!==play){paused=true;schedule()}}
 motion.onchange=()=>{if(motion.matches)paused=true;schedule()}
 document.addEventListener('visibilitychange',schedule)
 new MutationObserver(schedule).observe(dialog,{attributes:true,attributeFilter:['open']})
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(hero)
 schedule()
})()
