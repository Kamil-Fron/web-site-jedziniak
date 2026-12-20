import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {imageDimensions} from './image-dimensions.mjs'

const dir=mkdtempSync(join(tmpdir(),'viki-hero-')),password=randomUUID()
const rehearsal=process.argv.includes('--qa-release')
const server=spawn(process.execPath,['stage-local.mjs',...(rehearsal?['--qa-release']:[])],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const baseURL=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const ctx=await browser.newContext({baseURL,viewport:{width:390,height:844},serviceWorkers:'block'})
 const admin=await browser.newContext({baseURL,viewport:{width:390,height:844},serviceWorkers:'block'})
 const errors=[]
 for(const c of [ctx,admin]){
  await c.route('**/*',r=>new URL(r.request().url()).origin===baseURL||r.request().url().startsWith('blob:')?r.continue():r.abort())
  c.on('page',p=>{p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message))})
 }
 const p=await admin.newPage(),publicPage=await ctx.newPage()
 const api=admin.request,headers={Origin:baseURL},url='/api/admin/hero'
 assert.equal((await api.get(url)).status(),401)
 assert.equal((await api.put(url,{headers,data:{}})).status(),401)
 assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 const saved=async()=>await (await api.get(url)).json()
 const original=await saved()
 assert.equal(original.slides.length,3)
 await publicPage.goto('/')
 const preset=publicPage.locator('.vm-art picture')
 assert.deepEqual(await preset.locator('source').evaluate(x=>[Number(x.getAttribute('width')),Number(x.getAttribute('height'))]),[800,918])
 assert.equal(await preset.locator('img').getAttribute('fetchpriority'),'high')
 assert.notEqual(await preset.locator('img').getAttribute('loading'),'lazy')
 const body=s=>({headers,multipart:{state:JSON.stringify(s)}})
 assert.equal((await api.put(url,body({...original,seconds:1}))).status(),400)
 assert.equal((await api.put(url,body({...original,slides:[{id:777,crop:original.slides[0].crop}]}))).status(),400)
 const file=async(color,width=800,height=500,mime='image/png')=>{
  const raw=await p.evaluate(({color,width,height,mime})=>{
   const c=document.createElement('canvas');c.width=width;c.height=height
   const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,800,500)
   g.fillStyle='white';g.fillRect(80,60,40,40)
   return c.toDataURL(mime).split(',')[1]
  },{color,width,height,mime})
  return {name:'synthetic.'+mime.split('/')[1],mimeType:mime,buffer:Buffer.from(raw,'base64')}
 }
 const img=await file('#739878')
 assert.deepEqual(imageDimensions(img.buffer),[800,500])
 for(const mime of ['image/jpeg','image/webp'])assert.deepEqual(imageDimensions((await file('#739878',601,379,mime)).buffer),[601,379])
 assert.equal(imageDimensions(img.buffer.slice(0,18)),null)
 assert.equal((await api.post('/api/upload',{headers,multipart:{category:'kuchnia',images:img}})).status(),201)
 await admin.addInitScript(()=>localStorage.setItem('viki.guide.done.1','1'))
 await p.goto('/admin/dashboard.html#ustawienia')
 await p.getByRole('button',{name:'Wygląd strony',exact:true}).click()
 await p.locator('#hero-editor > summary').click()
 const form=p.locator('#hero-form')
 await form.waitFor()
 await form.locator('[name=title]').fill('Kuchnia dla dwojga')
 await form.locator('[name=accent]').fill('w Głobikowej')
 await form.locator('[name=description]').fill('Dąb & światło')
 for(let i=0;i<2;i++)await form.getByText('Usuń z pokazu').last().click()
 await p.click('#hero-library')
 await p.locator('#hero-choices div button').first().click()
 await p.setInputFiles('#hero-file',await file('#603429',1200,750))
 await form.locator('[maxlength="150"]').fill('Przykładowa wyspa')
 await form.getByText('Ustaw jako początkowy').last().click()
 await form.getByText('Wcześniej').last().click()
 const card=form.locator('#hero-list fieldset').nth(1)
 await card.locator('summary').click()
 await card.getByLabel('Telefon · Powiększenie').press('ArrowRight')
 await card.getByLabel('Komputer · Poziomo').press('ArrowRight')
 await form.locator('[name=seconds]').fill('7')
 await form.locator('[name=auto]').check()
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 for(const mode of ['phone','desktop']){
  await p.click('#hero-'+mode)
  const frame=p.frameLocator('#hero-modal iframe')
  await frame.getByText('w Głobikowej').waitFor()
  await frame.locator('.vm-art img').evaluate(img=>img.decode())
  assert.equal(await frame.locator('.vm-msg').textContent(),'')
  assert.equal(await frame.locator('[data-play]').getAttribute('aria-label'),'Zatrzymaj pokaz')
  await frame.locator('[data-index="1"]').click()
  await frame.locator('.vm-art picture:not([aria-hidden]) img[src*="1-1600"]').waitFor()
  await p.click('#hero-modal button')
 }
 assert.equal((await saved()).version,original.version)
 const submit=form.locator('[type=submit]')
 await submit.click()
 await p.locator('#hero-status').filter({hasText:'Zapisano pierwszy ekran'}).waitFor().catch(async e=>{console.log(await p.innerText('#hero-status'));throw e})
 const after=await saved()
 assert.equal(after.start,1)
 assert.deepEqual(after.slides[1].crop,[51,50,100,50,50,101])
 assert.equal(after.seconds,7)
 assert(after.auto)
 assert.equal((await api.put(url,body(original))).status(),409)
 const settings=await (await api.get('/api/admin/settings')).json()
 assert.equal((await api.put('/api/admin/settings',{headers,data:settings})).status(),200)
 assert.equal((await saved()).version,after.version)
 const gallery=await (await api.get('/api/gallery')).json()
 assert.equal(gallery.length,1)
 await publicPage.goto('/')
 assert.equal(await publicPage.locator('.vm-art img').getAttribute('alt'),'Przykładowa wyspa')
 assert.equal(await publicPage.locator('.vm-art img').evaluate(x=>x.naturalWidth),960)
 assert.deepEqual(await publicPage.locator('.vm-art picture > img').evaluate(x=>[Number(x.getAttribute('width')),Number(x.getAttribute('height'))]),[1200,750])
 assert.deepEqual(await publicPage.locator('.vm-art picture > source').evaluate(x=>[Number(x.getAttribute('width')),Number(x.getAttribute('height'))]),[960,600])
 assert.match(await publicPage.locator('.vm-art img').evaluate(x=>x.currentSrc),/mobile=1/)
 assert.equal(await publicPage.locator('.vm-copy p').textContent(),'Dąb & światło')
 await publicPage.click('[data-play]')
 await publicPage.click('[data-index="3"]')
 await publicPage.waitForFunction(()=>document.querySelector('.vm-art img').src.includes('/images/'))
 assert.deepEqual(await publicPage.locator('.vm-art picture > img').evaluate(x=>[Number(x.getAttribute('width')),Number(x.getAttribute('height'))]),[800,500])
 const carousel=publicPage.locator('.vm-hero')
 const prev=carousel.getByRole('button',{name:'Poprzedni kadr',exact:true})
 const next=carousel.getByRole('button',{name:'Następny kadr',exact:true})
 const checkIndex=async(idx)=>{
  await carousel.locator('[data-index="'+idx+'"][aria-pressed=true]').waitFor()
  await carousel.locator('.vm-art picture[aria-hidden]').waitFor({state:'detached'})
 }
 await publicPage.emulateMedia({reducedMotion:'reduce'})
 for(const [width,height] of [[320,568],[390,844],[1440,900]]){
  await publicPage.setViewportSize({width,height})
  await publicPage.goto('/')
  const sizes=await carousel.locator('.vm-control button').evaluateAll(nodes=>nodes.map(node=>{
   const r=node.getBoundingClientRect()
   return {w:r.width,h:r.height,left:r.left,right:r.right}
  }))
  assert.equal(sizes.length,6)
  assert(sizes.every(r=>r.w>=44&&r.h>=44&&r.left>=0&&r.right<=width))
  await checkIndex(2)
  await next.click()
  await checkIndex(3)
  await next.click()
  await checkIndex(1)
  await prev.click()
  await checkIndex(3)
  await prev.focus()
  await prev.press('Enter')
  await checkIndex(2)
  await prev.press('ArrowLeft')
  await checkIndex(1)
  await carousel.locator('[data-index="3"]').click()
  await checkIndex(3)
 }
 assert.equal((await api.put(url,body({...original,version:after.version,slides:original.slides.slice(0,1)}))).status(),200)
 await publicPage.reload()
 assert.equal(await prev.count(),0)
 assert.equal(await next.count(),0)
 assert.equal(await carousel.locator('[data-index],[data-play]').count(),0)
 const single=await saved()
 assert.equal((await api.put(url,body({...original,version:single.version}))).status(),200)
 assert.equal((await ctx.request.get(after.slides[1].src)).status(),404)
 assert.deepEqual(errors,[])
 console.log('OK HERO · uprawnienia, galeria, osobne zdjęcie, kolejność, start, kadry, oba podglądy, zapis, konflikt, reset')
}finally{await browser?.close();server.kill()}
