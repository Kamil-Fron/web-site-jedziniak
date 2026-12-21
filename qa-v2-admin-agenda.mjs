import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium,devices} from 'playwright'

const dir=mkdtempSync(join(tmpdir(),'viki-admin-agenda-')),password=randomUUID()
const srv=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const baseURL=(await once(srv.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 const headers={Origin:baseURL}
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const seed=await browser.newContext({baseURL})
 const api=seed.request
 assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 const from=await (await api.get('/api/admin/studio')).json(),today=from.today
 const later=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10)
 const year=Number(today.slice(0,4))
 const monthEnd=new Date(Date.UTC(year,Number(today.slice(5,7)),0)).toISOString().slice(0,10)
 const nextMonthEnd=new Date(Date.UTC(year,Number(today.slice(5,7))+1,0)).toISOString().slice(0,10)
 const visible=await api.get('/api/admin/inquiries-v2')
 assert.equal(visible.status(),200)
 let counter=100;
 async function fixture(name,meeting,reminder=''){
  const id=randomUUID()
  assert.equal((await api.post('/api/admin/manual',{headers,data:{id,name,phone:'000000'+(++counter),source:'Telefon',message:'Syntetyczny przypadek dla kalendarza pracowni.'}})).status(),201)
  const [lead]=await (await api.get('/api/admin/inquiries-v2?lead='+id)).json()
  const response=await api.put('/api/admin/inquiries-v2',{headers,data:{id,revision:lead.revision,status:'W realizacji',notes:'',reminder,archived:false,meeting:{date:'',time:'',town:'',address:'',description:'',duration:60,installs:[],...meeting}}})
  assert.equal(response.status(),200,await response.text())
  return id
 }
 const visit=(date,time,note,state='')=>({id:randomUUID(),date,time,note,state,address:'Ulica Próbna',minutes:100})
 const measurement=await fixture('PomiarQA',{date:today,time:'08:15',town:'Miejscowość QA',address:'Ulica QA 4',description:'Wnęka kuchenna'})
 const installation=await fixture('MontażeQA',{installs:[visit(today,'08:30','Pierwszy etap'),visit(today,'14:15','Drugi etap'),visit(today,'16:00','Odwołany etap','Odwołany'),visit(later(3),'10:15','Etap końcowy')]})
 await fixture('OddzwonićQA',{reminderTime:'11:00'},today)
 const next=await fixture('NastępnyQA',{date:later(1),time:'10:00',address:'Adres na jutro'})
 await seed.close()
 for(const width of [320,390,1366]){
  const context=await browser.newContext({...(width<500?devices['iPhone 13']:{}),viewport:{width,height:844},baseURL,reducedMotion:'reduce'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
  const p=await context.newPage()
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7500)
  assert.equal((await context.request.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
  await p.goto('/admin/dashboard.html#pulpit')
  const calendar=p.getByRole('button',{name:'Kalendarz',exact:true});await calendar.click()
  const agenda=p.locator('.cal-agenda'),grid=p.locator('.cal-month'),upcoming=p.locator('.cal-next')
  const date=p.getByLabel('Data kalendarza'),range=p.getByLabel('Okres kalendarza'),planner=p.locator('#calendar-term-planner')
  const add=agenda.getByRole('button',{name:'+ Termin',exact:true})
  const rows=agenda.locator('.cal-event')
  assert.equal(await date.inputValue(),today);assert.equal(await rows.count(),4)
  assert((await agenda.locator('.cal-heading').innerText()).startsWith('Dziś ·'))
  assert(await agenda.getByText('4 terminy',{exact:true}).isVisible())
  assert.deepEqual(await rows.locator('time').allTextContents(),['08:15','08:30','11:00','14:15'])
  assert(await rows.filter({hasText:'PomiarQA'}).getByText('Możliwa kolizja terminów',{exact:true}).isVisible())
  assert.equal(await agenda.getByText('Odwołany etap',{exact:true}).count(),0)
  assert(await agenda.getByText(/^Drugi etap/).isVisible())
  assert(await upcoming.getByRole('button',{name:/NastępnyQA/}).isVisible())
  assert(!await planner.isVisible());assert.equal(await add.getAttribute('aria-expanded'),'false')
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width)
  if(width<500){
   const current=await rows.first().boundingBox(),month=await grid.boundingBox()
   assert(current.y<844,'Pierwszy termin widoczny bez przewijania przy '+width)
   assert(current.y<month.y,'Agenda przed siatką miesiąca przy '+width)
  }
  await agenda.getByRole('button',{name:'Montaże',exact:true}).click()
  assert.deepEqual(await rows.locator('time').allTextContents(),['08:30','14:15'])
  await rows.filter({hasText:'Drugi etap'}).click()
  const drawer=p.locator('.case-drawer')
  await drawer.locator('.case-next').waitFor()
  assert.equal(await drawer.getAttribute('data-lead'),installation)
  assert.equal(await drawer.locator('[name=installTime]:visible').count(),0)
  await drawer.locator('.case-option').filter({hasText:'Montaż'}).click()
  await drawer.locator('.case-install-list .case-option').filter({hasText:'14:15'}).click()
  await drawer.locator('[name=installTime]').waitFor()
  assert.equal(await drawer.locator('[name=installTime]').inputValue(),'14:15')
  const savedNote='Drugi etap QA '+width;
  await drawer.locator('[name=installNote]').fill(savedNote)
  await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'})
  await drawer.getByRole('button',{name:'Zapisz montaż',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click();await drawer.waitFor({state:'detached'})
  await rows.filter({hasText:savedNote}).waitFor()
  assert.equal(await date.inputValue(),today)
  assert.equal(await agenda.getByRole('button',{name:'Montaże',exact:true}).getAttribute('aria-pressed'),'true')
  await agenda.getByRole('button',{name:'Wszystko',exact:true}).click()
  await upcoming.getByRole('button',{name:/NastępnyQA/}).click()
  await drawer.locator('.case-next').waitFor();assert.equal(await drawer.getAttribute('data-lead'),next)
  assert.equal(await drawer.locator('[name=time]:visible').count(),0)
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click();await drawer.waitFor({state:'detached'})
  await agenda.getByRole('button',{name:'Następny dzień',exact:true}).click()
  assert.equal(await date.inputValue(),later(1));assert(await rows.filter({hasText:'NastępnyQA'}).isVisible())
  await agenda.getByRole('button',{name:'Poprzedni dzień',exact:true}).click();assert.equal(await date.inputValue(),today)
  await range.selectOption('Tydzień')
  await agenda.getByRole('button',{name:'Następny tydzień',exact:true}).click();assert.equal(await date.inputValue(),later(7))
  const oldHeading=await agenda.locator('.cal-heading').innerText()
  await grid.getByRole('button',{name:'Następny miesiąc w siatce',exact:true}).click()
  assert.equal(await date.inputValue(),later(7));assert.equal(await agenda.locator('.cal-heading').innerText(),oldHeading)
  await date.fill(monthEnd)
  await range.selectOption('Miesiąc')
  await agenda.getByRole('button',{name:'Następny miesiąc',exact:true}).click()
  const expected=nextMonthEnd.slice(0,8)+String(Math.min(Number(monthEnd.slice(-2)),Number(nextMonthEnd.slice(-2)))).padStart(2,'0')
  assert.equal(await date.inputValue(),expected)
  await agenda.getByRole('button',{name:'Dziś',exact:true}).click()
  assert.equal(await date.inputValue(),today);assert.equal(await range.inputValue(),'Dzień')
  await add.click()
  assert.equal(await planner.isVisible(),true);assert.equal(await add.getAttribute('aria-expanded'),'true')
  assert(await planner.getByLabel('Rodzaj terminu').evaluate(el=>document.activeElement===el))
  await p.keyboard.press('Escape');assert(!await planner.isVisible())
  assert(await add.evaluate(el=>document.activeElement===el))
  await p.locator('#desk-actions summary').click();await p.locator('#desk-measure').click()
  assert(await planner.isVisible());assert.equal(await planner.getByLabel('Rodzaj terminu').inputValue(),'0')
  await planner.getByLabel('Nowy pomiar na wybrany dzień').selectOption(measurement)
  await planner.getByRole('button',{name:'Przygotuj pomiar'}).click()
  await drawer.locator('[name=time]').waitFor()
  assert.equal(await drawer.locator('[name=day]').inputValue(),today)
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click();await drawer.waitFor({state:'detached'})
  assert.deepEqual(errors,[])
  console.log('OK: agenda i siatka, dzień/tydzień/miesiąc, dwa montaże, kolizja, następny termin, planowanie z klawiaturą przy',width,'px')
  await context.close()
 }
}finally{await browser?.close();srv.kill()}
