import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'

const dir=mkdtempSync(join(tmpdir(),'viki-gallery-facebook-')),password=randomUUID()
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
 const page=await ctx.newPage(),errors=[],uploads=[],fbPosts=[]
 page.setDefaultTimeout(10000);page.on('pageerror',e=>(errors.push(e.message),console.log('PAGE ERROR:',e.stack)))
 let connect
 const waitConnection=new Promise(r=>connect=r)
 const meta={connected:true,pageId:'76543',pageName:'Fanpage QA',postPrefix:''}
 await page.route('**/api/admin/facebook/publish',async route=>{
  if(route.request().method()==='GET'){await waitConnection;await route.fulfill({json:meta});return}
  fbPosts.push(route.request().postDataJSON())
  if(fbPosts.length!==2){await route.fulfill({json:{published:true,pageName:meta.pageName,permalink:'https://www.facebook.com/76543/posts/12345'}});return}
  await route.fulfill({status:502,json:{error:'Meta nie potwierdziła wyniku publikacji.'}})
 })
 await page.route('**/api/upload',async route=>{
  const response=await route.fetch();if(response.ok())uploads.push((await response.json()).map(row=>row.id))
  await route.fulfill({response})
 })
 await page.goto('/admin/dashboard.html#galeria')
 await page.locator('#gallery-list').getByText('Nie ma jeszcze zdjęć',{exact:false}).waitFor()
 const openUpload=()=>page.locator('#gallery-library').getByRole('button',{name:'Dodaj zdjęcia',exact:true}).tap()
 await openUpload()
 await page.locator('#upload-category').selectOption('kuchnia')
 const target=page.locator('#destination'),field=page.locator('#facebook-upload')
 const check=page.locator('#facebook-upload input'),hint=page.locator('#upload-destination-hint')
 await target.selectOption('new')
 assert(await field.isHidden())
 connect()
 await page.locator('#facebook-gallery-state').getByText('Szkic nie trafia na Facebooka.',{exact:false}).waitFor()
 assert(await field.isHidden());assert(await check.isDisabled())
 await target.selectOption('inspiration')
 assert(await field.isHidden())
 assert.match(await hint.textContent(),/Inspiracje aranżacyjne/)
 await target.selectOption('')
 assert(await field.isVisible());assert(!(await check.isChecked()));assert(!(await check.isDisabled()))
 assert.match(await field.textContent(),/Fanpage QA/)
 await check.check()
 await page.locator('#upload-category').selectOption('salon')
 assert(!(await check.isChecked()))
 assert(await field.locator('textarea').isHidden())
 await page.locator('#upload-category').selectOption('kuchnia')
 await check.check();await target.selectOption('new');assert(await field.isHidden())
 await target.selectOption('');assert(!(await check.isChecked()))
 const pliki=await page.evaluate(()=>{
  return ['#705341','#1e5339','#645ab0','#b93342'].map((color,i)=>{
   const c=document.createElement('canvas');c.width=640;c.height=420
   const c2=c.getContext('2d');c2.fillStyle=color;c2.fillRect(0,0,640,420);c2.font='32px sans-serif';c2.fillStyle='white';c2.fillText('QA '+i,24,90)
   return c.toDataURL('image/png').split(',')[1]
  })
 })
 const ready=i=>({name:'qa-fb-'+i+'.png',mimeType:'image/png',buffer:Buffer.from(pliki[i],'base64')})
 const files=page.locator('#upload-form input[type=file]'),submit=page.locator('#upload-submit')
 page.on('dialog',d=>d.accept())
 await files.setInputFiles([ready(0),ready(1)])
 await check.check()
 await field.locator('textarea').fill('Post testowy z dwoma zdjęciami')
 await submit.click()
 const feedback=page.locator('#feedback')
 await feedback.getByText('Post opublikowano na Facebooku.',{exact:false}).waitFor()
 assert.deepEqual(fbPosts,[{pageId:meta.pageId,photoIds:uploads[0],message:'Post testowy z dwoma zdjęciami'}])
 assert.equal(uploads[0].length,2)
 await openUpload();await files.setInputFiles(ready(2));await submit.click()
 await feedback.getByText(/Dodano .*1.*widoczne osobno/, {exact:false}).waitFor()
 assert.equal(uploads[1].length,1);assert.equal(fbPosts.length,1)
 await openUpload();await files.setInputFiles(ready(3));await check.check()
 await field.locator('textarea').fill('Test rozłączenia Meta po zapisie strony')
 await submit.click()
 const publications=feedback.getByRole('link',{name:'Przejdź do Publikacji'})
 await publications.waitFor()
 assert.equal(fbPosts.length,2)
 assert.deepEqual(fbPosts[1].photoIds,uploads[2])
 const stored=await (await a.get('/api/gallery?mode=full')).json()
 assert(stored.some(row=>row.id===uploads[2][0]))
 await publications.click()
 await page.locator('#publikacje').getByRole('heading',{name:'Post na Facebooku'}).waitFor()
 const editor=page.locator('#facebook-publish-form')
 const lone=editor.locator('input[name=photo][value="'+uploads[1][0]+'"]')
 await lone.check()
 await editor.locator('textarea').fill('Post z wcześniej zapisanym zdjęciem')
 await editor.getByRole('button',{name:'Opublikuj na Facebooku',exact:true}).click()
 await editor.getByText('Post opublikowany.',{exact:true}).waitFor()
 assert.deepEqual(fbPosts[2],{pageId:meta.pageId,photoIds:uploads[1],message:'Post z wcześniej zapisanym zdjęciem'})
 assert.equal(uploads.length,3)
 assert.deepEqual(errors,[])
 console.log('OK: połączenie Meta po wyborze szkicu, wyłączenie dla inspiracji, dwa zdjęcia → jeden symulowany post, zapis bez Facebooka, zapis mimo błędu Meta oraz osobny post z biblioteki')
}finally{await browser?.close();server.kill()}
