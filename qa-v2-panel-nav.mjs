import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
const password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-day-')),VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert(base?.startsWith('http://127.0.0.1:'))
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome',headless:true})
 for(const width of [320,390,1366]){
  const ctx=await browser.newContext({baseURL:base,viewport:{width,height:840},isMobile:width<500,hasTouch:width<500})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  const headers={Origin:base},a=ctx.request
  assert((await a.post('/api/login',{headers,data:{username:'admin',password}})).ok())
  const page=await ctx.newPage(),errors=[]
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/admin/dashboard.html#pulpit')
  const nav=page.getByRole('navigation',{name:'Sekcje panelu'}), more=nav.getByRole('button',{name:'Więcej'}), settings=nav.getByRole('link',{name:'Ustawienia'});
  await nav.getByRole('link',{name:'Pulpit'}).waitFor()
  if(width<500){
   assert.equal(await nav.getByRole('link').count(),3)
   assert((await more.boundingBox()).height>=44)
   await more.focus();await page.keyboard.press('Enter');await settings.waitFor()
   const menuRows=await nav.locator('.switch-extra a').evaluateAll(nodes=>nodes.map(x=>Math.round(x.getBoundingClientRect().top)))
   assert.equal(new Set(menuRows).size,4,'each action needs a separate row')
   await settings.focus();await page.keyboard.press('Escape');
   assert.equal(await more.getAttribute('aria-expanded'),'false')
   assert(await more.evaluate(x=>x===document.activeElement))
   await more.click();await settings.click()
   await page.waitForURL('**#ustawienia')
   await nav.locator('.switch-more[data-current=true]').waitFor()
   assert.equal(await nav.locator('#switch-extra').isVisible(),false)
  }else{
   assert.equal(await nav.getByRole('link').count(),7)
   assert.equal(await more.isVisible(),false)
   await settings.click()
  }
  await page.getByRole('heading',{name:'Ustawienia',exact:true}).waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(errors,[])
  await ctx.close()
  console.log('PASS Nawigacja panelu: '+width+' px')
 }
}finally{await browser?.close();server.kill()}
