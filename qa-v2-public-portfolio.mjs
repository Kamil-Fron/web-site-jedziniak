import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {chromium} from 'playwright'

// Isolated public routes, no external traffic and no access to the owner's preview.
const dir=mkdtempSync(join(tmpdir(),'viki-portfolio-'))
const server=spawn(process.execPath,['stage-local.mjs'],{
 env:{...process.env,VIKI_PORT:'0',VIKI_LOCAL_DATA_DIR:dir,VIKI_LOCAL_PASSWORD:randomUUID(),VIKI_SHOW_LOCAL_PASSWORD:'0'},
 stdio:['ignore','pipe','inherit']
})
let browser,db
try{
 const baseURL=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const canvas=await browser.newPage()
 const images=await canvas.evaluate(()=>['#253e31','#bea986','#8c7555'].map((color,i)=>{
  const c=document.createElement('canvas')
  c.width=i===1?360:800;c.height=i===1?640:450
  const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,c.width,c.height)
  return c.toDataURL('image/webp').split(',')[1]
 }))
 await canvas.close()
 db=new DatabaseSync(join(dir,'test.sqlite'))
 db.exec('PRAGMA busy_timeout = 5000') // Let the local server finish a concurrent fixture transaction.
 const files=new Map()
 const add=(id,slug,title,category,alts,featuredHome=false,published=1)=>{
  const details=JSON.stringify({town:'Łódź',summary:'Opis projektu testowego',featuredHome})
  if(slug)db.prepare('INSERT INTO projects(id,category,slug,title,details,published) VALUES(?,?,?,?,?,?)').run(slug,category,slug,title,details,published)
  alts.forEach((alt,i)=>{
   const name=randomUUID()+'.webp',bytes=Buffer.from(images[i],'base64')
   files.set(id+i,'/images/'+name)
   db.prepare("INSERT INTO photos(id,filename,category,alt,mime) VALUES(?,?,?,?,'image/webp')").run(id+i,name,category,alt)
   db.prepare('INSERT INTO photo_bytes VALUES(?,?)').run(name,bytes)
   db.prepare('INSERT INTO image_previews VALUES(?,?)').run(name,bytes)
   if(slug)db.prepare('INSERT INTO project_photos VALUES(?,?,?)').run(name,slug,i)
  })
 }
 db.exec('BEGIN')
 add(11,'kuchnia-qa','Kuchnia z wyspą','kuchnia',['Wyspa','Witryna ryflowana','Blat'],true)
 add(21,'demo-v2-qa','Salon pokazowy','salon',['Zabudowa'])
 add(31,null,null,'kuchnia',['Zdjęcie przykładowe: Jasna kuchnia'])
 add(41,'szkic-qa','Prywatny szkic QA','kuchnia',['Niepubliczne'],true,0)
 db.exec('COMMIT')
 const errors=[]
 const context=async(width,height,touch)=>{
  const ctx=await browser.newContext({baseURL,viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'})
  await ctx.route('**/*',route=>{
   const url=new URL(route.request().url())
   if(url.origin!==baseURL||/facebook|inquiry|notification/.test(url.pathname)&&route.request().method()==='POST'){
    errors.push('Zablokowano żądanie '+url.pathname);return route.abort()
   }
   return route.continue()
  })
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
  ctx.setDefaultTimeout(7500)
  return ctx
 }
 const inView=async l=>assert(await l.evaluate(n=>{
  const r=n.getBoundingClientRect()
  return r.width>=42&&r.height>=42&&r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1
 }),l.toString())
 const focused=l=>l.evaluate(n=>document.activeElement===n)
 const tabTo=async(page,l)=>{
  await l.waitFor()
  for(let i=0;i<60;i++){
   if(await focused(l))return
   await page.keyboard.press('Tab')
  }
  assert.fail('Niedostępne przez Tab '+l)
 }
 for(const [width,height,touch] of [[390,844,true],[1366,800,false],[320,640,false]]){
  const ctx=await context(width,height,touch),p=await ctx.newPage()
  const use=async l=>{
   if(touch)return l.tap()
   await tabTo(p,l);await p.keyboard.press('Enter')
  }
  const guest=ctx.request
  const home=await (await guest.get('/api/site-settings?view=home')).json()
  assert.deepEqual(home.homeProjects.map(x=>[x.slug,x.photoCount]),[['kuchnia-qa',3]])
  assert(!(await (await guest.get('/api/gallery')).json()).some(x=>x.id===41))
  for(const path of ['/realizacje/szkic-qa',files.get(41),files.get(41)+'?size=small'])assert.equal((await guest.get(path)).status(),404)
  await p.goto('/')
  const featured=p.locator('#home-project-grid')
  await featured.locator('a').waitFor()
  assert.match(await featured.textContent(),/3 zdjęcia/)
  assert.equal(await featured.locator('a').getAttribute('href'),'/realizacje/kuchnia-qa')
  await use(p.locator('.vm-links a[href="/galeria.html"]'))
  await p.waitForURL('**/galeria.html')
  const card=p.locator('#gallery-all>.studio-photos .work-tile')
  await card.waitFor()
  assert.equal(await card.count(),1)
  assert.equal(await p.locator('.gallery-demos .work-demo').textContent(),'DEMO')
  assert.equal(await p.locator('.gallery-examples .idea-tag').textContent(),'Inspiracja')
  assert.doesNotMatch(await p.locator('main').innerText(),/Prywatny szkic QA/)
  await use(p.locator('.studio-filters a[href*="kategoria=kuchnia"]'))
  const search=p.getByRole('searchbox',{name:'Szukaj w galerii'})
  if(!touch)await tabTo(p,search)
  await search.fill('ryflowana')
  assert.equal(await card.count(),1)
  assert.equal(await p.locator('.gallery-examples,.gallery-demos').count(),0)
  const thumb=card.locator('.work-shots button').first(),dialog=p.locator('dialog.ff[open]')
  await use(thumb)
  await dialog.waitFor()
  assert.equal(await dialog.locator('.v-caption').textContent(),'2 z 3')
  assert.equal(new URL(p.url()).searchParams.get('foto'),'12')
  const heart=dialog.locator('.v-primary [data-save]'),ask=dialog.locator('.v-primary a')
  await inView(heart);await inView(ask)
  await use(heart)
  assert.equal(await heart.getAttribute('aria-pressed'),'true')
  await p.keyboard.press('ArrowRight')
  assert.equal(await heart.getAttribute('data-save'),'f13')
  if(!touch)assert(await focused(heart))
  assert.equal(await dialog.locator('.v-like textarea').count(),0)
  await p.keyboard.press('ArrowLeft')
  assert.equal(await dialog.locator('.v-more details').count(),1)
  await dialog.locator('.v-like textarea').fill('Detal witryny')
  await p.keyboard.press('Escape')
  await dialog.waitFor({state:'hidden'})
  await p.waitForFunction(()=>document.activeElement?.closest('.work-shots'))
  assert(await focused(thumb))
  assert.equal(await search.inputValue(),'ryflowana')
  const project=card.locator('.gallery-project-link')
  if(touch)await use(project)
  else{
   await p.keyboard.press('Shift+Tab')
   assert(await focused(project),'Shift+Tab powinien przenieść fokus z miniatury na link projektu')
   await p.keyboard.press('Enter')
  }
  await p.waitForURL('**/realizacje/kuchnia-qa?*')
  const back=new URL(await p.locator('.project-gallery-return').getAttribute('href'),baseURL)
  assert.equal(back.searchParams.get('szukaj'),'ryflowana')
  assert.equal(back.searchParams.get('kategoria'),'kuchnia')
  const cover=p.locator('.day-frame [data-project-image]')
  await use(cover);await dialog.waitFor()
  await p.keyboard.press('ArrowRight')
  assert.equal(await heart.getAttribute('aria-pressed'),'true')
  assert.equal(await ask.getAttribute('href'),'/index.html?wybor=f12#contact')
  await inView(heart);await inView(ask)
  await p.keyboard.press('Escape')
  await dialog.waitFor({state:'hidden'})
  assert(await focused(cover))
  await use(p.locator('[data-save-project]'))
  await use(p.locator('.vm-heart'))
  const album=p.getByRole('dialog',{name:'Kolekcja inspiracji'})
  await use(album.getByRole('button',{name:'Zapytaj o zapisane'}))
  const selection=p.locator('#v-selection')
  await selection.getByText('Notatka: Detal witryny',{exact:true}).waitFor()
  assert.equal(await selection.locator('li').count(),2)
  assert.match(await selection.innerText(),/Zdjęcie 2/)
  assert.match(await selection.innerText(),/Cała realizacja/)
  assert.equal(await selection.locator('#share-notes:checked').count(),0)
  for(const [key,path] of [['f12','/galeria.html?foto=12'],['pkuchnia-qa','/realizacje/kuchnia-qa']]){
   const editor=selection.locator('#inquiry-note-'+key)
   assert.equal(await editor.locator('a').getAttribute('href'),path)
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('OK',width,touch?'dotyk':'klawiatura','od głównej do zapytania, zdjęcie i cały projekt')
  await ctx.close()
 }
 const saved=await context(390,844,true),homePage=await saved.newPage()
 await homePage.goto('/')
 // Simulate the user advancing after native focus restoration but before the queued close handler.
 async function checkLateClose(selector){
  await homePage.locator('dialog.ff[open]').evaluate((dialog,selector)=>{
   dialog.addEventListener('close',()=>{
    document.querySelector(selector).focus()
    dialog.dataset.observedClose='1'
   },{once:true,capture:true})
  },selector)
  await homePage.keyboard.press('Escape')
  await homePage.locator('dialog.ff[data-observed-close]').waitFor({state:'attached'})
  assert(await focused(homePage.locator(selector)),'Zamknięcie podglądu nie może cofnąć fokusu z '+selector)
 }
 const tile=homePage.locator('#home-project-grid .home-work')
 await tile.locator('[data-save]').tap()
 await tile.locator('a').tap()
 const saveProject=homePage.locator('[data-save-project]')
 await saveProject.waitFor()
 assert.equal(await saveProject.getAttribute('aria-pressed'),'true')
 await homePage.locator('.day-frame [data-project-image]').tap()
 await checkLateClose('[data-save-project]')
 await saveProject.tap()
 await homePage.locator('.project-gallery-return').tap()
 const saveCard=homePage.locator('#gallery-all>.studio-photos [data-save]')
 await saveCard.waitFor()
 assert.equal(await saveCard.getAttribute('aria-pressed'),'false')
 await homePage.locator('.work-shots button').first().tap()
 await checkLateClose('#gallery-all>.studio-photos .gallery-project-link')
 await saved.close()
 // The home page may list only the projects explicitly chosen by the workshop.
 db.exec("UPDATE projects SET details=json_set(details,'$.featuredHome',json('false')) WHERE published=1")
 const ctx=await context(390,844,true),p=await ctx.newPage()
 await p.goto('/')
 const fallback=p.locator('#home-projects a.text-link')
 await fallback.waitFor()
 assert.equal(await p.locator('#home-project-grid a').count(),0)
 await fallback.tap()
 await p.waitForURL('**/galeria.html')
 await p.locator('.work-jump').tap()
 await p.locator('.gallery-examples .work-open').tap()
 const viewer=p.locator('dialog.ff[open]')
 await viewer.waitFor()
 assert.match(await viewer.locator('.ff-copy small').textContent(),/Inspiracja/)
 assert.equal(await viewer.locator('.ff-title a').count(),0)
 assert.equal(await viewer.locator('[data-next]').isVisible(),false)
 await viewer.locator('[data-close]').tap()
 await viewer.waitFor({state:'hidden'})
 await p.locator('.gallery-demos .work-open').tap()
 assert.match(await viewer.locator('.ff-copy small').textContent(),/DEMO/)
 await viewer.locator('.ff-title a').tap()
 await p.locator('.project-demo').waitFor()
 await p.locator('.project-actions .cta').tap()
 await p.locator('#v-selection').getByText(/DEMO/).first().waitFor()
 await ctx.close()
 assert.deepEqual(errors,[])
 console.log('OK brak wyróżnień, oznaczenie inspiracji i DEMO, prywatny szkic')
}finally{
 db?.close()
 await browser?.close()
 server.kill()
}
