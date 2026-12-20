import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import {chromium,request} from 'playwright'

const dir=mkdtempSync(join(tmpdir(),'viki-demo-')),password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser,guest
try{
 const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
 const db=new DatabaseSync(join(dir,'test.sqlite')),demoPhoto=randomUUID()+'.png',ownPhoto=randomUUID()+'.png'
 const demoSlug='demo-v2-visibility-example',ownSlug='wlasna-realizacja'
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf2sAAAAASUVORK5CYII=','base64')
 const details=JSON.stringify({featuredHome:true,summary:'Przykład do kontroli widoczności.'})
 const demoLead=randomUUID(),oldDemoLead=randomUUID(),ownLead=randomUUID(),publicLead=randomUUID(),ts=Date.now()
 db.exec('BEGIN')
 for(const [id,file,slug,title] of [[11,demoPhoto,demoSlug,'DEMO · Przykład'],[12,ownPhoto,ownSlug,'Własna realizacja']]){
  db.prepare("INSERT INTO photos(id,filename,category,alt,mime) VALUES(?,?,'kuchnia',?,'image/png')").run(id,file,title)
  db.prepare('INSERT INTO photo_bytes VALUES(?,?)').run(file,png)
  db.prepare("INSERT INTO projects(id,slug,category,title,details,published) VALUES(?,?,'kuchnia',?,?,1)").run(slug,slug,title,details)
  db.prepare('INSERT INTO project_photos VALUES(?,?,0)').run(file,slug)
 }
 for(const slot of ['home','contact','kuchnia'])db.prepare('INSERT INTO page_covers VALUES(?,11)').run(slot)
 for(const [id,name,email,status] of [[demoLead,'DEMO · Klient przykład','','manual'],[oldDemoLead,'DEMO V2 · Krótkie','demo@example.invalid','manual'],[ownLead,'Własny klient','','manual'],[publicLead,'DEMO V2 · Nazwa niesyntetyczna','kontakt@example.invalid','stored']]){
  db.prepare("INSERT INTO lead_v2 VALUES(?,?,?,?,'Miasto','kuchnia','Przykładowa treść zapytania',?)").run(id,ts,name,email,status)
 }
 db.exec('COMMIT')
 db.close()
 guest=await request.newContext({baseURL:base})
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome',headless:true})
 const ctx=await browser.newContext({baseURL:base,viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
 const headers={Origin:base},endpoint='/api/admin/demo-visibility',a=ctx.request
 assert.equal((await guest.get(endpoint)).status(),401)
 assert.equal((await guest.put(endpoint,{headers,data:{revision:0,projects:false,inquiries:false}})).status(),401)
 assert.equal((await a.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 assert.equal((await a.put(endpoint,{headers:{Origin:'https://example.invalid'},data:{revision:0,projects:false,inquiries:false}})).status(),403)
 assert.equal((await a.put(endpoint,{headers,data:{revision:0,projects:'false',inquiries:false}})).status(),400)
 const page=await ctx.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/admin/dashboard.html#ustawienia')
 await page.getByRole('button',{name:'Dane testowe',exact:true}).click()
 const card=page.locator('#demo-visibility-card'),form=card.locator('form')
 await card.waitFor()
 const projects=form.getByRole('checkbox',{name:/realizacje DEMO/i}),inquiries=form.getByRole('checkbox',{name:/zapytania DEMO/i}),save=form.getByRole('button',{name:'Zapisz widoczność'})
 assert(await projects.isChecked());assert(await inquiries.isChecked())
 assert(await card.evaluate(node=>node.getBoundingClientRect().right<=innerWidth))
 const set=async (control,checked)=>{
  await control.setChecked(checked)
  const res=page.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith(endpoint))
  await save.click();assert.equal((await res).status(),200)
  await form.getByText('Zapisano.',{exact:false}).waitFor()
 }
 const json=async (client,url)=>(await client.get(url)).json()
 const has=(photos,slug)=>photos.some(p=>p.project?.slug===slug)
 const ids=async()=>new Set((await json(a,'/api/admin/inquiries-v2')).map(x=>x.id))
 const homepage=()=>json(guest,'/api/site-settings?view=home')
 const studio=()=>json(a,'/api/admin/studio')
 assert(has(await json(guest,'/api/gallery'),demoSlug))
 assert((await ids()).has(demoLead));assert((await ids()).has(oldDemoLead))
 assert.equal((await guest.get('/realizacje/'+demoSlug)).status(),200)
 const fullStudio=await studio()
 const brand=await json(a,'/api/admin/settings')
 await set(projects,false)
 assert(await inquiries.isChecked())
 const gallery=await json(guest,'/api/gallery?category=kuchnia')
 const adminGallery=await json(a,'/api/gallery?mode=full')
 assert(!has(gallery,demoSlug));assert(has(gallery,ownSlug));assert(!has(adminGallery,demoSlug))
 assert(!(await json(guest,'/api/categories')).kuchnia.some(x=>x.id===11))
 assert.equal((await guest.get('/realizacje/'+demoSlug)).status(),404)
 assert.equal((await guest.get('/realizacje/'+ownSlug)).status(),200)
 assert.equal((await guest.get('/images/'+demoPhoto+'?size=small')).status(),404)
 assert.equal((await guest.get('/images/'+ownPhoto)).status(),200)
 const home=await homepage()
 assert(!home.covers.home);assert.deepEqual(home.homeProjects.map(x=>x.slug),[ownSlug])
 const homePage=await guest.get('/')
 assert.equal(homePage.status(),200)
 assert(!(await homePage.text()).includes(demoPhoto))
 assert((await ids()).has(demoLead))
 assert.equal((await a.put(endpoint,{headers,data:{revision:0,projects:true,inquiries:true}})).status(),409)
 await set(inquiries,false)
 assert(!(await projects.isChecked()))
 for(const name of [demoLead,oldDemoLead])assert(!(await ids()).has(name))
 for(const name of [ownLead,publicLead])assert((await ids()).has(name))
 assert.deepEqual(await json(a,'/api/admin/inquiries-v2?lead='+demoLead),[])
 const cleanStudio=await studio()
 assert.equal(cleanStudio.current.inquiries,fullStudio.current.inquiries-2)
 assert(cleanStudio.tasks.every(t=>t.id!==demoLead&&t.id!==oldDemoLead))
 assert(!has(await json(guest,'/api/gallery'),demoSlug))
 const brandSave=await a.put('/api/admin/settings',{headers,data:{revision:brand.revision,settings:{...brand.settings,about:'Dane właściciela, nie DEMO'}}})
 assert.equal(brandSave.status(),200)
 assert.equal((await json(a,endpoint)).projects,false)
 assert.equal((await json(a,endpoint)).inquiries,false)
 await set(projects,true)
 assert(!(await inquiries.isChecked()))
 assert(has(await json(guest,'/api/gallery'),demoSlug))
 assert(!(await ids()).has(demoLead))
 assert.equal((await guest.get('/images/'+demoPhoto)).status(),200)
 assert.equal((await homepage()).covers.home.slug,demoSlug)
 await set(inquiries,true)
 assert((await ids()).has(demoLead))
 assert.deepEqual((await studio()).current,fullStudio.current)
 const afterBrand=await json(a,'/api/admin/settings')
 assert.equal(afterBrand.settings.companyName,brand.settings.companyName)
 assert.equal(afterBrand.settings.about,'Dane właściciela, nie DEMO')
 await page.reload()
 await page.getByRole('button',{name:'Dane testowe',exact:true}).click()
 await card.waitFor()
 assert(await projects.isChecked());assert(await inquiries.isChecked())
 assert.deepEqual(errors,[])
 console.log('OK DEMO: dwa niezależne przełączniki, galeria, zdjęcia, strona główna, panel, raport, powrót danych i ochrona dostępu')
}finally{await guest?.dispose();await browser?.close();server.kill()}
