import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'

const password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-access-')),VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const ctx=await browser.newContext({baseURL:base,viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
 const page=await ctx.newPage(),errors=[]
 page.setDefaultTimeout(10000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  window.violations=[]
  document.addEventListener('securitypolicyviolation',e=>window.violations.push(e.effectiveDirective))
 })
 const login=await page.goto('/admin')
 assert.equal(new URL(login.url()).pathname,'/login')
 assert.match(login.headers()['content-security-policy'],/script-src 'self'/)
 const field=page.locator('#password'),save=page.locator('[type=submit]')
 await field.fill('synthetic-wrong')
 await page.getByRole('button',{name:'Pokaż hasło'}).click()
 assert.equal(await field.getAttribute('type'),'text')
 await save.click()
 await page.getByText('Nieprawidłowy login lub hasło.').waitFor()
 assert.equal(await field.getAttribute('type'),'password')
 assert(await field.evaluate(e=>document.activeElement===e))
 assert.deepEqual(await page.evaluate(()=>window.violations),[])
 await field.fill(password)
 await save.click()
 await page.waitForURL('**/admin/dashboard.html')
 await page.getByRole('link',{name:'Zapytania',exact:true}).click()
 await page.locator('#manual-case').waitFor()
 await page.locator('#manual-case summary').click()
 const draft=page.locator('#manual-case [name=name]')
 await draft.fill('Roboczy wpis QA')
 const search=page.getByRole('searchbox',{name:'Szukaj w zgłoszeniach'})
 await search.fill('Pracownia QA')
 await page.getByRole('button',{name:'Do kontaktu',exact:true}).click()
 const refresh=page.locator('#refresh-inbox')
 await page.route('**/api/admin/inbox',r=>r.fulfill({status:503,json:{}}),{times:1})
 await refresh.click()
 await page.getByText('Lista nie została odświeżona.',{exact:false}).waitFor()
 assert.equal(await search.inputValue(),'Pracownia QA')
 await refresh.click()
 await page.getByText('Zgłoszenia odświeżone.').waitFor()
 assert.equal(await draft.inputValue(),'Roboczy wpis QA')
 assert.equal(await search.inputValue(),'Pracownia QA')
 assert.equal(await page.getByRole('button',{name:'Do kontaktu',exact:true}).getAttribute('aria-pressed'),'true')
 await page.getByRole('button',{name:'Wyczyść filtry'}).click()
 assert.equal(await search.inputValue(),'')
 assert(await search.evaluate(e=>document.activeElement===e))
 assert.deepEqual(await page.evaluate(()=>window.violations),[])
 assert.equal((await ctx.request.post('/api/logout',{headers:{Origin:'https://example.invalid'}})).status(),403)
 assert.equal((await ctx.request.get('/api/session/keep-alive')).status(),200)
 await page.locator('#logout').click()
 await page.waitForURL('**/login')
 assert.equal((await ctx.request.get('/api/admin/inbox')).status(),401)
 await page.goto('/wizytowka.html')
 await page.locator('#qr svg').waitFor()
 for(const width of [320,390,768,1366]){
  await page.setViewportSize({width,height:844})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  const qr=await page.locator('#qr').boundingBox(),caption=await page.locator('#qr figcaption').boundingBox()
  assert(caption.y>=qr.y&&caption.y+caption.height<=qr.y+qr.height+1)
  const actions=await page.locator('.card-share button').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()))
  assert.equal(actions.length,3)
  for(const [i,a] of actions.entries()){
   assert(a.height>=44)
   for(const b of actions.slice(i+1))assert(b.left>=a.right+6||b.top>=a.bottom+6)
  }
 }
 await page.goto('/galeria.html')
 await page.getByRole('link',{name:'Zapytaj o meble',exact:true}).click()
 await page.waitForURL('**#contact')
 await page.locator('#contact').waitFor()
 await page.goto('/prezentacja.html')
 await page.getByRole('link',{name:'Zobacz realizacje'}).click()
 await page.waitForURL('**/galeria.html')
 assert.deepEqual(errors,[])
 console.log('PASS Logowanie, CSP, ponowienie, szkic i filtry, obce źródło, wylogowanie, wizytówka i pusta galeria')
}finally{await browser?.close();server.kill()}
