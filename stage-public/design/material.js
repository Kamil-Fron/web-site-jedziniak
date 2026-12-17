(()=>{
 const root=document.querySelector('.mt')
 const buttons=[...root.querySelectorAll('[data-choice]')]
 const notes=root.querySelectorAll('[data-note]')
 const photos=root.querySelectorAll('.mt-photo img')
 buttons.forEach((button,i)=>{
  button.onclick=()=>buttons.forEach((b,j)=>{
   b.setAttribute('aria-pressed',String(i===j))
   notes[j].hidden=i!==j
   if(photos[j])photos[j].style.opacity=i===j?'1':'0'
  })
  button.onkeydown=e=>{
   const next={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-1,ArrowDown:i+1,Home:0,End:buttons.length-1}[e.key]
   if(next===undefined)return
   e.preventDefault()
   const b=buttons[(next+buttons.length)%buttons.length]
   b.focus({preventScroll:true})
   b.click()
  }
 })
})()
