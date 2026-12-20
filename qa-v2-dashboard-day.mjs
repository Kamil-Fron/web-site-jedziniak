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
  await page.route('**/api/admin/studio',async r=>{
   const live=await (await r.fetch()).json(),today=live.today
   const v=(id,time,state='')=>({id,date:today,time,state,minutes:60,address:'Adres montażu QA',note:'Notatka montażu QA'})
   await r.fulfill({json:{...live,tasks:[
    {id:randomUUID(),name:'Dwa montaże QA',status:'W realizacji',category:'kuchnia',reminder:'',day:'',state:'',installs:[v('later','13:30'),v('closed','07:00','Odbyty'),v('early','09:30')]},
    {id:randomUUID(),name:'Pomiar QA',status:'Umówiony pomiar',category:'kuchnia',reminder:'',day:today,time:'10:00',state:'',duration:45,meeting_address:'Adres pomiaru QA',meeting_description:'Notatka pomiaru QA'},
    {id:randomUUID(),name:'Nowe zapytanie QA',status:'Nowe',category:'kuchnia',day:'',state:'',reminder:''}]}})
  })
  await page.goto('/admin/dashboard.html#pulpit')
  const plan=page.getByRole('button',{name:'Plan dnia',exact:true})
  const schedule=page.locator('.desk-columns article').filter({has:page.getByRole('heading',{name:'Terminy dziś',exact:true})})
  await schedule.waitFor().catch(async e=>{console.error(page.url(),errors, (await page.locator('body').innerText()).slice(0,1200));throw e})
  assert.equal(await plan.getAttribute('aria-pressed'),'true')
  assert.deepEqual(await schedule.locator('time').allTextContents(),['Dziś · 09:30 · 60 min','Dziś · 10:00 · 45 min','Dziś · 13:30 · 60 min'])
  assert.deepEqual(await schedule.locator('.desk-event-kind').allTextContents(),['Montaż','Pomiar','Montaż'])
  assert.equal(await schedule.getByText(/Możliwa kolizja terminów/).count(),2)
  assert.equal(await schedule.getByText('Notatka montażu QA',{exact:true}).count(),2)
  assert.equal(await schedule.locator('details').count(),0)
  assert.equal(await page.locator('.desk-columns article').filter({has:page.getByRole('heading',{name:'Do zrobienia',exact:true})}).getByText('Nowe zapytanie QA').count(),1)
  await page.locator('.desk-count[data-filter=today]').click()
  assert.equal(await page.locator('.desk-count[data-filter=today]').getAttribute('aria-pressed'),'true')
  assert(await page.getByRole('heading',{name:'Terminy dziś',exact:true}).evaluate(e=>e===document.activeElement))
  await page.getByRole('button',{name:'Pokaż cały plan'}).click()
  await page.getByRole('button',{name:'Tablica',exact:true}).click()
  assert(await page.locator('.command-panel').isVisible())
  await plan.click()
  assert(await schedule.isVisible())
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  if(width===390){
   await page.unroute('**/api/admin/studio')
   await page.route('**/api/admin/studio',async r=>{
    const live=await (await r.fetch()).json(), tomorrow=new Date(Date.parse(live.today)+86400000).toISOString().slice(0,10)
    await r.fulfill({json:{...live,tasks:[{id:randomUUID(),name:'Jutrzejsza wizyta QA',status:'Umówiony pomiar',reminder:'',day:tomorrow,state:'',time:'09:45',meeting_address:'Adres przyszłego terminu QA'}]}})
   })
   await page.reload()
   await schedule.getByRole('heading',{name:'Najbliższy termin'}).waitFor()
   assert(await schedule.getByText('Jutrzejsza wizyta QA').isVisible())
  }
  assert.deepEqual(errors,[])
  await ctx.close()
  console.log('PASS Plan dnia, pomiar i dwa montaże: '+width+' px')
 }
}finally{await browser?.close();server.kill()}
