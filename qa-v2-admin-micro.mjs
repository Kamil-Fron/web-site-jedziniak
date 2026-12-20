import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'

const dir=mkdtempSync(join(tmpdir(),'viki-motion-')),password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome',headless:true})
 const ctx=await browser.newContext({baseURL:base,viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
 const headers={Origin:base},a=ctx.request
 assert.equal((await a.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 assert.equal((await a.post('/api/admin/manual',{headers,data:{id:randomUUID(),source:'Telefon',phone:'000000055',name:'Karta animacji QA',message:'Widok i podmenu'}})).status(),201)
 const page=await ctx.newPage(),errors=[]
 page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message))
 let releaseGallery
 const galleryWait=new Promise(r=>releaseGallery=r)
 await page.route('**/api/gallery?mode=full',async route=>{await galleryWait;await route.continue()},{times:1})
 await page.goto('/admin/dashboard.html#galeria')
 const list=page.locator('#gallery-list')
 await list.locator('.gallery-placeholder').first().waitFor()
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.gallery-placeholder')).opacity==='1')
 assert.equal(await list.getAttribute('aria-busy'),'true')
 assert.equal(await list.locator('[aria-hidden=true]').count(),3)
 releaseGallery()
 await list.getByText('Nie ma jeszcze zdjęć', {exact:false}).waitFor()
 assert.equal(await list.getAttribute('aria-busy'),null)
 const library=page.locator('#gallery-library'), author=page.getByRole('article',{name:'Dodaj zdjęcia',exact:true});
 assert(await library.isVisible());assert(await author.isHidden());
 const addPhotos=library.getByRole('button',{name:'Dodaj zdjęcia',exact:true})
 await addPhotos.tap()
 assert(await library.isHidden());assert(await author.isVisible());
 await page.waitForFunction(()=>document.activeElement?.id==='upload-category')
 await page.setViewportSize({width:320,height:740})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await page.setViewportSize({width:390,height:844})
 const upload=page.locator('#upload-submit'),meter=page.locator('#upload-meter'),uploadStatus=page.locator('#upload-status')
 const photos=await page.evaluate(()=>{
  return ['#705341','#1e5339'].map((color,i)=>{
   const c=document.createElement('canvas');c.width=640;c.height=420
   const c2=c.getContext('2d');c2.fillStyle=color;c2.fillRect(0,0,640,420);c2.font='32px sans-serif';c2.fillStyle='white';c2.fillText('QA '+i,24,90)
   return c.toDataURL('image/png').split(',')[1]
  })
 })
 await page.locator('#upload-category').selectOption('kuchnia')
 await page.locator('#destination').selectOption('new')
 await page.locator('input[name=projectTitle]').fill('Kuchnia QA animacja')
 const fileInput=page.locator('#upload-form input[type=file]');
 const files=photos.map((p,i)=>({name:'qa-'+i+'.png',mimeType:'image/png',buffer:Buffer.from(p,'base64')}));
 const photoCount=page.locator('#upload-photo-count');
 await fileInput.setInputFiles(files[0]);
 assert.match(await photoCount.textContent(),/1 zdjęcie/);
 await fileInput.setInputFiles([files[1],{...files[0],name:'qa-do-usuniecia.png'}]);
 assert.match(await photoCount.textContent(),/3 zdjęcia/);
 const removal=page.getByRole('button',{name:'Usuń z wyboru: qa-do-usuniecia.png'});
 assert(await removal.isVisible());
 await removal.click();
 assert.match(await photoCount.textContent(),/2 zdjęcia/);
 assert.equal(await fileInput.evaluate(e=>Array.from(e.files,f=>f.name).join(',')),'qa-0.png,qa-1.png');
 await fileInput.setInputFiles(Array.from({length:5},(_,i)=>({...files[0],name:'qa-extra-'+i+'.png'})));
 assert.match(await uploadStatus.textContent(),/do 6 zdjęć/);
 assert.match(await photoCount.textContent(),/2 zdjęcia/);
 assert.equal(await fileInput.evaluate(e=>e.files.length),2);

 await page.evaluate(()=>{
  window.uploadPhases=[]
  const b=document.querySelector('#upload-submit'),progress=document.querySelector('#upload-meter')
  new MutationObserver(()=>{window.uploadPhases.push([b.dataset.phase,b.textContent,progress.value,progress.max])}).observe(b,{attributes:true,childList:true,subtree:true})
 })
 let rejectFirst
 const uploadPaused=new Promise(r=>rejectFirst=r)
 await page.route('**/api/upload',async r=>{await uploadPaused;await r.fulfill({status:503,json:{error:'Próba nieudana QA'}})},{times:1})
 await upload.click()
 await page.locator('#upload-submit[data-phase=sending]').waitFor()
 assert(await upload.isDisabled())
 assert.equal(await meter.getAttribute('value'),null)
 assert(await uploadStatus.getByText('Wysyłam i zapisuję zdjęcia…').count()||/Wysyłam/.test(await uploadStatus.textContent()))
 const phases=await page.evaluate(()=>window.uploadPhases)
 assert(phases.some(([phase,text,value,max])=>phase==='prepare'&&text.includes('1 z 2')&&value===0&&max===2),JSON.stringify(phases))
 assert(phases.some(([phase,text,value,max])=>phase==='prepare'&&text.includes('2 z 2')&&value===1&&max===2),JSON.stringify(phases))
 rejectFirst()
 await uploadStatus.getByText('Próba nieudana QA').waitFor()
 assert(!(await upload.isDisabled()))
 assert.equal(await page.locator('#upload-form input[type=file]').evaluate(x=>x.files.length),2)
 assert(await meter.isHidden())
 const saved=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/upload'))
 await upload.click();assert((await saved).ok())
 await page.locator('#feedback').getByText('Zapisano szkic.',{exact:false}).waitFor()
 assert(await library.isVisible());assert(await author.isHidden());
 await list.getByText(/Kuchnia QA animacja/).first().waitFor()
 assert(await meter.isHidden())
 assert((await upload.textContent()).includes('Zapisz szkic realizacji'))
 const search=page.getByRole('searchbox',{name:'Szukaj w realizacjach'})
 await search.fill('nieznany opis')
 await list.getByText('Nie znaleziono zdjęć',{exact:false}).waitFor()
 await search.fill('kuchnia QA')
 assert.equal(await list.locator('.portfolio-project').count(),1)
 const details=list.locator('.portfolio-project-photos')
 assert.equal(await details.locator('article.photo').count(),0)
 await details.locator('summary').tap()
 await details.locator('article.photo').nth(1).waitFor()
 assert.equal(await details.locator('article.photo').count(),2)
 await details.locator('summary').tap()

 const tabsArea=page.getByRole('group',{name:'Widok realizacji'});
 await tabsArea.getByRole('button',{name:'Na stronie',exact:true}).tap()
 assert.equal(await list.locator('.portfolio-project').count(),0)
 await tabsArea.getByRole('button',{name:'Inspiracje',exact:true}).tap()
 assert.equal(await list.locator('.portfolio-project').count(),0)
 await tabsArea.getByRole('button',{name:'Szkice',exact:true}).tap()
 assert.equal(await list.locator('.portfolio-project').count(),1)
 await list.getByRole('button',{name:'Dodaj zdjęcia do: Kuchnia QA animacja'}).tap()
 assert(await library.isHidden());assert(await author.isVisible());
 await page.waitForFunction(()=>document.activeElement===document.querySelector('#upload-form input[type=file]'))
 const target=await page.locator('#destination').inputValue()
 assert.ok(target&&target!=='new')
 assert.equal(await page.locator('#upload-category').inputValue(),'kuchnia')
 assert.match(await page.locator('#upload-destination-hint').textContent(),/Kuchnia QA animacja.*niewidocznym szkicu/)
 const third=await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=640;c.height=420
  const x=c.getContext('2d');x.fillStyle='#414b66';x.fillRect(0,0,640,420)
  return c.toDataURL('image/png').split(',')[1]
 })
 await page.locator('#upload-form input[type=file]').setInputFiles({name:'qa-new.png',mimeType:'image/png',buffer:Buffer.from(third,'base64')})
 await author.getByRole('button',{name:'Wróć do realizacji',exact:false}).tap()
 assert(await library.isVisible());assert(await author.isHidden());
 await page.waitForFunction(()=>document.activeElement?.id==='portfolio-add')
 await list.getByRole('button',{name:'Dodaj zdjęcia do: Kuchnia QA animacja'}).tap()
 assert.equal(await page.locator('#upload-form input[type=file]').evaluate(x=>x.files.length),1)
 assert.equal(await page.locator('#destination').inputValue(),target)
 const appended=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/upload'))
 await upload.click();assert((await appended).ok())
 await list.getByText('Kuchnie · 3 zdjęcia').waitFor()
 const rows=await(await a.get('/api/gallery?mode=full')).json()
 assert.equal(rows.filter(x=>x.project?.id===target&&!x.project.published).length,3)
 await page.locator('#gallery-list .portfolio-project').getByRole('button',{name:'Edytuj realizację: Kuchnia QA animacja'}).tap()
 const album=page.getByRole('dialog',{name:'Edycja realizacji'})
 await album.getByLabel('Widoczna w galerii').check()
 await album.getByRole('button',{name:'Zapisz realizację'}).click()
 await album.waitFor({state:'hidden'})
 await tabsArea.getByRole('button',{name:'Na stronie',exact:true}).tap()
 await list.getByRole('button',{name:'Edytuj realizację: Kuchnia QA animacja'}).waitFor()
 await list.getByText('Zdjęcia i okładki · 3').tap()
 await list.locator('article.photo').nth(2).waitFor()
 assert.equal(await list.locator('article.photo:visible').count(),3)
 for(const width of [320,390,1366]){
  await page.setViewportSize({width,height:844})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'width '+width)
 }
 await page.setViewportSize({width:390,height:844})

 await page.locator('a[href="#pulpit"]').click()
 const tabs=page.getByRole('group',{name:'Widok pulpitu'})
 const board=tabs.getByRole('button',{name:'Tablica'}),plan=tabs.getByRole('button',{name:'Plan dnia'}),cal=tabs.getByRole('button',{name:'Kalendarz'})
 await plan.waitFor()
 assert.equal(await plan.getAttribute('aria-pressed'),'true')
 const selectedX=async()=>await tabs.evaluate(node=>new DOMMatrix(getComputedStyle(node,'::before').transform).m41)
 await board.focus();await page.keyboard.press('Enter')
 assert.equal(await board.getAttribute('aria-pressed'),'true')
 await page.waitForFunction(()=>Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.command-switch'),'::before').transform).m41)<0.2)
 const left=await selectedX()
 await cal.tap()
 await page.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelector('.command-switch'),'::before').transform).m41>100)
 assert((await selectedX())>left)
 await board.click()
 await page.locator('.command-card').filter({hasText:'Karta animacji QA'}).click()
 const drawer=page.getByRole('dialog',{name:'Karta klienta'}),more=drawer.getByRole('button',{name:'Więcej działań'})
 const archived=drawer.getByRole('button',{name:'Archiwizuj sprawę'})
 const before=await drawer.locator('.case-status').boundingBox()
 await more.focus();await page.keyboard.press('Enter');await archived.waitFor()
 assert.equal(await more.getAttribute('aria-expanded'),'true')
 const after=await drawer.locator('.case-status').boundingBox()
 assert.equal(after.y,before.y)
 assert(await drawer.evaluate(d=>d.scrollWidth<=d.clientWidth+1))
 const moreBox=await more.boundingBox(),menuBox=await drawer.locator('.case-overflow').boundingBox()
 assert(Math.abs(menuBox.x+menuBox.width-moreBox.x-moreBox.width)<4)
 await page.keyboard.press('Tab');assert(await archived.evaluate(b=>b===document.activeElement))
 await page.keyboard.press('Escape')
 assert(await archived.isHidden());assert(await more.evaluate(b=>b===document.activeElement))
 assert(await drawer.isVisible())
 await drawer.getByRole('button',{name:'Zamknij ×'}).click()
 await page.emulateMedia({reducedMotion:'reduce'})
 assert.equal(await tabs.evaluate(b=>getComputedStyle(b,'::before').transitionDuration),'0s')
 await page.locator('.switch-more').click()
 await page.locator('a[href="#ustawienia"]').click()
 await page.getByRole('button',{name:'Dane testowe',exact:true}).click()
 const demo=page.locator('#demo-visibility-form'),toggle=demo.getByRole('checkbox',{name:/realizacje DEMO/i})
 await demo.waitFor()
 assert(await toggle.isChecked())
 assert.equal(await toggle.evaluate(b=>getComputedStyle(b.nextElementSibling,'::after').transitionDuration),'0s')
 await toggle.focus();await page.keyboard.press('Space')
 assert(!(await toggle.isChecked()))
 assert.equal((await (await a.get('/api/admin/demo-visibility')).json()).projects,true)
 const set=page.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/api/admin/demo-visibility'))
 await demo.getByRole('button',{name:'Zapisz widoczność'}).click();assert((await set).ok())
 assert.equal((await (await a.get('/api/admin/demo-visibility')).json()).projects,false)
 await page.setViewportSize({width:320,height:740})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await page.setViewportSize({width:1366,height:850})
 await page.locator('a[href="#pulpit"]').click()
 await tabs.waitFor()
 await board.click()
 assert.equal(await board.getAttribute('aria-pressed'),'true')
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await page.locator('#desk-actions summary').click()
 await page.locator('#desk-add').click()
 await page.waitForFunction(()=>document.activeElement?.id==='upload-category')
 assert(await author.isVisible());assert(await library.isHidden());
 await author.getByRole('button',{name:'Wróć do realizacji',exact:false}).click()
 assert(await library.isVisible());assert(await author.isHidden());
 await page.locator('#guide-open').click()
 await page.locator('#guide-show').click()
 await page.waitForFunction(()=>document.activeElement?.id==='upload-category')
 await page.locator('#guide-resume').click()
 assert(await author.isVisible())
 assert.deepEqual(errors,[])
 console.log('OK mikrointerakcje: przygotowanie i wysyłka, błąd i ponowienie, szkielet, wyszukiwanie, biblioteka, osobny dodawacz i dokładanie zdjęć, zakładki, menu, przełączniki i ograniczony ruch')
}finally{await browser?.close();server.kill()}
