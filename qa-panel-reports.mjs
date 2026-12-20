import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const out=mkdtempSync('.qa-operacje-')
console.log(out)
const browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
try{
 for(const mode of ['test','production']){
 const password=randomUUID()
 const server=spawn(process.execPath,['stage-local.mjs',...(mode==='production'?['--qa-release']:[])],{env:{...process.env,VIKI_LOCAL_DATA_DIR:out,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
 try{
  const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
  assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
  const ctx=await browser.newContext({baseURL:base,viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  const page=await ctx.newPage(),errors=[]
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.text().includes('Content Security Policy'))errors.push(e.text())})
  const goto=async name=>page.goto('/admin/dashboard.html#'+name)
  await page.goto('/login')
  await page.locator('#password').fill(password)
  await page.locator('[type=submit]').click()
  await page.waitForURL('**/dashboard.html')
  await goto('opinie')
  const f=page.locator('#review-form')
  await f.locator('[name=author]').fill('Przykład QA')
  await f.locator('[name=quote]').fill('Opinia syntetyczna do wewnętrznego testu formularza.')
  await f.locator('[name=rating]').selectOption('4')
  await f.getByText('Podgląd opinii').click()
  await f.getByText('★★★★',{exact:false}).waitFor()
  await f.getByText('Zapisz opinię').click()
  const review=page.locator('#reviews > details')
  await review.locator('.admin-list-summary').getByText('4/5 · Szkic').waitFor()
  const published=async()=>(await ctx.request.get('/api/testimonials')).json()
  assert.equal((await published()).length,0)
  await review.locator('.admin-list-summary').click()
  await review.locator('[name=published]').check()
  await review.getByText('Zapisz zmiany').click()
  await review.locator('.admin-list-summary').getByText('4/5 · Na stronie').waitFor()
  assert.equal((await published())[0].rating,4)
  await review.locator('.admin-list-summary').click()
  page.once('dialog',d=>d.accept())
  await review.getByText('Usuń opinię').click()
  await page.locator('#reviews .empty').waitFor()
  assert.equal((await published()).length,0)
  console.log(mode,'opinia · 4 gwiazdki, podgląd, szkic, publikacja, usunięcie')
  await goto('statystyki')
  await page.getByText('CSV porównania').waitFor()
  for(const days of ['7','90','30']){
   const r=page.waitForResponse(r=>r.url().endsWith('studio?days='+days))
   await page.locator('#period').selectOption(days)
   assert.equal((await r).status(),200)
  }
  await page.locator('#statystyki summary').click()
  await page.fill('#period-from','2026-12-01')
  await page.fill('#period-to','2026-12-10')
  await page.click('#period-show')
  await page.getByText('2026-12-01 – 2026-12-10',{exact:false}).waitFor()
  const download=page.waitForEvent('download')
  await page.getByText('CSV porównania').click()
  assert.match(readFileSync(await (await download).path(),'utf8'),/Miara;2026-12-01 do 2026-12-10/)
  console.log(mode,'raporty 7/30/90, własny zakres i CSV')
  await goto('ustawienia')
  await page.locator('#settings-form [name=availability]').waitFor()
  await page.locator('[data-settings-to=demo]').waitFor({state:mode==='test'?'visible':'hidden'})
  assert.equal(await page.locator('[data-settings-to=demo]').isVisible(),mode==='test')
  await page.locator('#logout').click()
  await page.waitForURL('**/login')
  assert.deepEqual(errors,[])
  console.log(mode,'ustawienia DEMO i wylogowanie')
  await ctx.close()
 }finally{server.kill()}
 }
}finally{await browser.close()}
