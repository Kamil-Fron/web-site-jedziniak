import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'

const password=randomUUID(),dir=mkdtempSync(join(tmpdir(),'viki-admin-settings-'))
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_PORT:'0',VIKI_LOCAL_DATA_DIR:dir,VIKI_LOCAL_PASSWORD:password},stdio:['ignore','pipe','inherit']})
let browser
try{
 const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome',headless:true})
 const ctx=await browser.newContext({baseURL:base,viewport:{width:320,height:740},isMobile:true,hasTouch:true})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
 await ctx.addInitScript(()=>localStorage.setItem('viki.guide.done.1','1'))
 const headers={Origin:base},endpoint='/api/admin/settings'
 assert.equal((await ctx.request.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 const p=await ctx.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 let saveRequests=0
 p.on('request',r=>{if(r.method()==='PUT'&&r.url().endsWith(endpoint))saveRequests++})
 const group=name=>p.getByRole('group',{name:'Grupy ustawień'}).getByRole('button',{name,exact:true})
 const save=p.getByRole('button',{name:'Zapisz ustawienia',exact:true})
 const availability=p.locator('[name=availability]'),company=p.locator('[name=companyName]'),email=p.locator('[name=notificationEmail]')
 const fit=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)
 await p.goto('/admin/dashboard.html#ustawienia')
 assert.equal(await group('Terminy').getAttribute('aria-pressed'),'true')
 assert(await company.isHidden());assert(await email.isHidden())
 assert(await fit())
 await availability.selectOption('Wstrzymane zapisy')
 await group('Dane pracowni').click()
 assert(await save.evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight),'zapis ma być widoczny przed przewinięciem danych pracowni')
 const original=await company.inputValue()
 await company.fill('')
 await group('Terminy').click()
 await save.click()
 await p.waitForFunction(()=>document.activeElement?.name==='companyName')
 assert.equal(await group('Dane pracowni').getAttribute('aria-pressed'),'true')
 assert.equal(saveRequests,0)
 await company.fill(original+' QA')
 await group('Połączenia').click()
 await email.fill('pracownia@example.invalid')
 assert.equal(await group('Połączenia').getAttribute('aria-pressed'),'true')
 assert(await availability.isHidden());assert(await fit())
 const put=p.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith(endpoint))
 await save.click()
 assert.equal((await put).status(),200)
 await p.locator('#settings-status').getByText(/Ustawienia zapisane/).waitFor()
 const data=await (await ctx.request.get(endpoint)).json()
 assert.equal(data.settings.availability,'Wstrzymane zapisy')
 assert.equal(data.settings.companyName,original+' QA')
 assert.equal(data.settings.notificationEmail,'pracownia@example.invalid')
 assert.equal(saveRequests,1)
 await group('Wygląd strony').click()
 assert(await p.locator('#hero-editor').isVisible());assert(await p.locator('#workshop-form').isVisible())
 await group('Dane testowe').click()
 assert(await save.isHidden());assert(await p.locator('#demo-visibility-form').isVisible())
 await p.setViewportSize({width:390,height:844})
 await p.reload()
 await group('Połączenia').click()
 await p.waitForFunction(()=>document.querySelector('[name=notificationEmail]').value==='pracownia@example.invalid')
 await p.getByRole('link',{name:'Pulpit',exact:true}).click()
 await p.locator('#desk-actions summary').click()
 await p.locator('#desk-availability').click()
 await p.waitForFunction(()=>document.activeElement?.name==='availability')
 assert.equal(await group('Terminy').getAttribute('aria-pressed'),'true')
 assert.equal(await availability.inputValue(),'Wstrzymane zapisy')
 assert(await fit())
 assert.deepEqual(errors,[])
 console.log('OK ustawienia: grupy, 320/390 px, walidacja w innej sekcji, wspólny zapis, zapis po przeładowaniu i skrót pulpitu')
}finally{await browser?.close();server.kill()}
