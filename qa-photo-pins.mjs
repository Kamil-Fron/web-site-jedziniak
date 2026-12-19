import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
try{
 for(const width of [390,1366]){
  const p=await browser.newPage({viewport:{width,height:800},hasTouch:true})
  await p.setContent('<body class="studio"><dialog class="ff"><div class="ff-stage"><div class="v-frame"><img></div></div></dialog>')
  await p.addStyleTag({path:'stage-public/design/frame.css'})
  await p.addScriptTag({path:'stage-public/design/frame.js'})
  await p.evaluate(async()=>{
   document.querySelector('dialog').showModal()
   const img=document.querySelector('img')
   img.src=document.createElement('canvas').toDataURL()
   await img.decode()
   window.vikiPins(img.parentNode,img,[{x:85,y:50,label:'Opis testowy wykończenia jasnych frontów kuchennych'}])
  })
  const pin=p.locator('button'),note=p.locator('.photo-bubble')
  await pin.hover()
  const box=await note.boundingBox()
  await p.mouse.move(box.x+10,box.y+10,{steps:30})
  assert(await note.isVisible(),'hover bridge')
  await p.keyboard.press('Escape')
  assert(await p.locator('dialog').isVisible()&&!await note.isVisible())
  await p.keyboard.press('Tab')
  assert(await note.isVisible())
  await p.keyboard.press('Escape')
  await pin.tap()
  assert(await note.isVisible())
  await pin.tap()
  assert(!await note.isVisible())
  await p.evaluate(()=>{const f=document.querySelector('.v-frame');f.classList.add('zoom');f.scrollLeft=f.scrollWidth})
  await pin.tap()
  const r=await note.boundingBox(),f=await p.locator('.v-frame').boundingBox()
  assert(r&&r.x>=f.x&&r.x+r.width<=f.x+f.width+1,'zoom bounds')
  console.log('OK',width)
 }
}finally{await browser.close()}
