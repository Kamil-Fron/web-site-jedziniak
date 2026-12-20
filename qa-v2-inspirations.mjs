import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'

const password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{
 env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-inspirations-')),
  VIKI_LOCAL_PASSWORD:password,VIKI_PORT:'0',VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']
})
let browser
try{
 const baseURL=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const ctx=await browser.newContext({baseURL,viewport:{width:390,height:844},reducedMotion:'reduce'})
 const visitors=await browser.newContext({baseURL,viewport:{width:390,height:844},reducedMotion:'reduce'})
 const headers={Origin:baseURL},api=ctx.request,guest=visitors.request
 assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 const admin=await ctx.newPage(),pub=await visitors.newPage()
 await admin.addInitScript(()=>localStorage.setItem('viki.guide.done.1','1'))
 await admin.goto('/admin/dashboard.html#galeria')
 const image=async color=>{
  const data=await admin.evaluate(color=>{
   const c=document.createElement('canvas');c.width=640;c.height=450
   const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,640,450);x.fillStyle='white';x.fillText('TEST V2',80,70)
   return c.toDataURL('image/png').split(',')[1]
  },color)
  return {name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')}
 }
 const regularData={category:'kuchnia',destination:'',images:await image('#13446b')}
 const upload=async data=>api.post('/api/upload',{headers,multipart:data})
 assert.equal((await guest.post('/api/upload',{headers,multipart:regularData})).status(),401)
 const regular=await upload(regularData)
 assert.equal(regular.status(),201)
 const [work]=await regular.json()
 assert.doesNotMatch(work.alt,/przykładowe/i)
 await admin.getByRole('button',{name:'Dodaj zdjęcia',exact:true}).click()
 await admin.selectOption('#upload-category','kuchnia')
 const target=admin.getByLabel('Dodaj jako')
 await target.selectOption({label:'Inspiracja aranżacyjna'})
 assert.equal(await admin.locator('#project-name').isVisible(),false)
 assert.equal(await admin.locator('#facebook-upload').isVisible(),false)
 assert.equal(await admin.locator('[name=publishFacebook]').isDisabled(),true)
 const description='Jasne fronty i drewniany blat'
 await admin.getByLabel('Krótki opis inspiracji (opcjonalnie)').fill(description)
 await admin.reload()
 await admin.waitForFunction(()=>document.querySelector('#destination').value==='inspiration')
 await admin.getByRole('button',{name:'Dodaj zdjęcia',exact:true}).click()
 assert.equal(await admin.locator('[name=inspirationDescription]').inputValue(),description)
 await admin.locator('#upload-form input[type=file]').setInputFiles(await image('#a78a57'))
 const ok=admin.waitForResponse(r=>r.url().endsWith('/api/upload')&&r.request().method()==='POST')
 await admin.getByRole('button',{name:'Dodaj inspirację',exact:true}).click()
 const created=await ok
 assert.equal(created.status(),201)
 const [one]=await created.json()
 await admin.locator('#gallery-list .photo').filter({hasText:'Inspiracja aranżacyjna'}).waitFor()
 await admin.locator('#feedback').filter({hasText:'Zobacz je w sekcji'}).waitFor()
 assert.match(one.alt,/^Zdjęcie przykładowe: Jasne/)
 const entry=(await (await guest.get('/api/gallery?category=kuchnia')).json()).find(x=>x.id===one.id)
 assert.ok(entry&&!entry.project)
 assert.equal((await guest.get(entry.src)).status(),200)
 assert.equal((await api.post('/api/admin/projects',{headers,data:{title:'Nie jest realizacją',category:'kuchnia',published:true,ids:[entry.id]}})).status(),400)
 const library=await (await api.get('/api/admin/library?ids='+work.id+','+entry.id)).json()
 assert.deepEqual(library.items.map(x=>x.id),[work.id])
 const regularEdit=await api.put('/api/admin/media',{headers,data:{action:'describe',ids:[one.id],alt:'Nie usuwaj oznaczenia'}})
 assert.equal((await regularEdit.json()).changed,0)
 const edit=await api.put('/api/admin/media',{headers,data:{action:'describe-inspiration',ids:[one.id],alt:'Jasne fronty z ryflowaniem'}})
 assert.equal((await edit.json()).changed,1)
 const second={category:'kuchnia',destination:'inspiration',inspirationDescription:'Gładkie dębowe fronty',operation:randomUUID(),images:await image('#634423')}
 assert.equal((await upload({...second,inspirationDescription:'a'.repeat(131)})).status(),400)
 assert.equal((await upload(second)).status(),201)
 assert.equal((await upload(second)).status(),200)
 assert.equal((await upload({...second,inspirationDescription:'Inny opis'})).status(),409)
 await pub.goto('/galeria.html?kategoria=kuchnia')
 const ideas=pub.getByRole('region',{name:'Inspiracje aranżacyjne'})
 await ideas.waitFor()
 assert.match(await ideas.innerText(),/To nie są realizacje naszej pracowni/)
 assert.equal(await pub.locator('#gallery-all > .studio-photos figure').count(),1)
 assert.equal(await ideas.locator('figure').count(),2)
 await ideas.getByRole('button',{name:/Powiększ: .*Jasne fronty/}).click()
 const viewer=pub.getByRole('dialog',{name:'Przeglądanie zdjęć'})
 await viewer.waitFor()
 assert.equal(await viewer.locator('.v-strip button').count(),2)
 assert.equal(await viewer.getByRole('link',{name:'Zapytaj o podobne meble'}).getAttribute('href'),'/index.html?wybor=f'+entry.id+'#contact')
 await pub.keyboard.press('Escape');await viewer.waitFor({state:'hidden'})
 await ideas.locator('[data-save="f'+entry.id+'"]').click()
 await pub.getByRole('button',{name:'Moje inspiracje (1)'}).waitFor()
 for(const width of [320,390,1440]){
  await pub.setViewportSize({width,height:900})
  assert.ok(await pub.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await pub.waitForFunction(w=>innerWidth===w,width)
  const [workHeading,inspirationHeading]=await pub.locator('#main h1, .gallery-examples h2').evaluateAll(nodes=>nodes.map(el=>{
   const s=getComputedStyle(el);return [s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight,s.letterSpacing]
  }))
  assert.deepEqual(inspirationHeading,workHeading)
  assert.equal(await ideas.locator('h2 i').evaluate(el=>getComputedStyle(el).fontStyle),'italic')
 }
 await pub.goto('/galeria.html?kategoria=salon')
 await pub.locator('#gallery-state').waitFor({state:'hidden'})
 assert.equal(await pub.locator('.gallery-examples').count(),0)
 console.log('OK Inspiracje · panel, publiczna galeria, rozdzielone powiększenie, album, ponowny zapis, brak w bibliotece FB')
}finally{
 await browser?.close()
 server.kill()
}
