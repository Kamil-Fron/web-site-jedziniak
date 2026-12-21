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
 env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-project-switch-')),VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},
 stdio:['ignore','pipe','inherit']
})
let browser
try{
 const baseURL=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const ctx=await browser.newContext({baseURL,viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
 const visitorCtx=await browser.newContext({baseURL})
 for(const scope of [ctx,visitorCtx])await scope.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
 const api=ctx.request,guest=visitorCtx.request,headers={Origin:baseURL}
 assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 const page=await ctx.newPage(),pub=await visitorCtx.newPage(),errors=[]
 page.setDefaultTimeout(10000);page.on('pageerror',err=>errors.push(err.message))
 await page.addInitScript(()=>localStorage.setItem('viki.guide.done.1','1'))
 await page.goto('/admin/dashboard.html#galeria')
 const list=page.locator('#gallery-list')
 const admin=()=>api.get('/api/gallery?mode=full').then(r=>r.json())
 const settings=()=>guest.get('/api/site-settings?view=home').then(r=>r.json())
 const fields=(data,h=headers,client=api)=>client.put('/api/admin/projects/visibility',{headers:h,data})
 const save=data=>api.post('/api/admin/projects',{headers,data})
 const seed=async title=>{
  const data=await page.evaluate(t=>{
   const c=document.createElement('canvas');c.width=640;c.height=430
   const x=c.getContext('2d');x.fillStyle='#755f4a';x.fillRect(0,0,640,430);x.fillStyle='#fff';x.fillText(t,45,75);return c.toDataURL('image/png').split(',')[1]
  },title)
  const result=await api.post('/api/upload',{headers,multipart:{category:'kuchnia',destination:'new',title,images:{name:'fake.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')}}})
  assert.equal(result.status(),201)
  const [file]=await result.json(),proj=(await admin()).find(x=>x.id===file.id).project
  return {file,proj}
 }
 const title='Kuchnia z ręcznie frezowanym uchwytem QA', target=await seed(title), original=target.proj
 const details={category:'kuchnia',title,ids:[target.file.id],id:original.id,revision:original.revision,summary:'Krótki opis',description:'Dłuższy opis',featured:false,featuredHome:false,published:false,points:[{photo:target.file.id,x:16,y:42,label:'Front'}]}
 assert.equal((await save(details)).status(),200)
 const others=[]
 for(let i=0;i<3;i++){
  const other='Wizytówka, nowsza '+i,{file,proj}=await seed(other)
  others.push(proj.id)
  assert.equal((await save({title:other,category:'kuchnia',ids:[file.id],id:proj.id,revision:proj.revision,published:true,featuredHome:true})).status(),200)
 }
 const lookup=async()=>(await admin()).find(x=>x.id===target.file.id).project
 const baseline=await lookup(),url='/realizacje/'+baseline.slug
 const flags={id:baseline.id,revision:baseline.revision,field:'featured',enabled:true}
 assert.equal((await fields(flags,headers,guest)).status(),401)
 assert.equal((await fields(flags,{Origin:'https://example.invalid'})).status(),403)
 assert.equal((await fields({...flags,field:'description'})).status(),400)
 const card=list.locator('.portfolio-project').filter({hasText:title})
 const control=label=>card.getByRole('switch',{name:label+': '+title,exact:true})
 const home=control('Na stronie głównej'),gallery=control('W galerii'),showcase=control('Wyróżnij na wizytówce')
 const state=(control,enabled)=>page.waitForFunction(([selector,enabled])=>[...document.querySelectorAll('[role=switch]')].find(x=>x.getAttribute('aria-label')===selector)?.getAttribute('aria-checked')===String(enabled),[control,enabled])
 const inspect=async(label,enabled)=>state(label+': '+title,enabled)
 const update=async(label,enabled,byKey)=>{
  const reply=page.waitForResponse(r=>r.url().endsWith('/api/admin/projects/visibility'))
  const current=control(label)
  if(byKey)await current.press('Space');else await current.click()
  assert.equal((await reply).status(),200)
  await inspect(label,enabled)
 }
 await page.reload()
 await card.getByText('Szkic',{exact:true}).waitFor()
 await update('Na stronie głównej',true,true)
 await update('Wyróżnij na wizytówce',true,false)
 assert.match(await card.innerText(),/dopiero po publikacji/)
 assert.equal((await guest.get(url)).status(),404)
 assert.equal((await guest.get(target.file.src)).status(),404)
 assert.equal((await settings()).homeProjects.length,3)
 assert(!(await settings()).homeProjects.some(x=>x.slug===baseline.slug))
 assert.equal((await fields(flags)).status(),409)
 await page.setViewportSize({width:1366,height:900})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await update('W galerii',true,true)
 await card.getByText('Na stronie',{exact:true}).waitFor()
 assert(await gallery.evaluate(x=>x===document.activeElement))
 const published=await lookup()
 assert.equal(published.revision,baseline.revision+3)
 for(const key of ['id','title','position','slug','summary','description','points'])assert.deepEqual(published[key],baseline[key])
 const hp=(await settings()).homeProjects
 assert.equal(hp.length,3);assert(!hp.some(x=>x.slug===baseline.slug))
 const newer=(await admin()).find(x=>x.project?.id===others.at(-1)).project
 assert.equal((await fields({id:newer.id,revision:newer.revision,field:'featuredHome',enabled:false})).status(),200)
 const updated=(await settings()).homeProjects
 assert.equal(updated.length,3);assert.equal(updated.at(-1).slug,baseline.slug)
 assert.equal((await guest.get(url)).status(),200)
 assert.equal((await guest.get(target.file.src)).status(),200)
 await pub.goto('/wizytowka.html')
 await pub.locator('.studio-photos a').first().waitFor()
 assert.equal(await pub.locator('.studio-photos a').first().innerText(),title)
 await page.route('**/api/admin/projects/visibility',r=>r.fulfill({status:503,json:{error:'Próba nieudana QA'}}),{times:1})
 await home.click()
 await page.locator('#feedback').getByText('Próba nieudana QA').waitFor()
 assert.equal(await home.getAttribute('aria-checked'),'true')
 assert((await lookup()).featuredHome)
 await update('W galerii',false,false)
 await card.getByText('Szkic',{exact:true}).waitFor()
 assert.equal(await showcase.getAttribute('aria-checked'),'true')
 assert.equal(await home.getAttribute('aria-checked'),'true')
 assert.equal((await guest.get(url)).status(),404)
 assert(!(await settings()).homeProjects.some(x=>x.slug===baseline.slug))
 await pub.reload()
 await pub.locator('.studio-photos a').first().waitFor()
 assert(!(await pub.locator('.studio-photos').innerText()).includes(title))
 await page.setViewportSize({width:390,height:844})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log('OK szybka widoczność projektu (390/1366): klawiatura, trzy pola, publiczność, limit strony głównej, priorytet wizytówki, rewizja, błąd bez utraty wyboru')
}finally{
 await browser?.close()
 server.kill()
}
