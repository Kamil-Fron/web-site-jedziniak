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
 const ctx=await browser.newContext({baseURL:base,viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const allowed=new URL(base).origin;
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===allowed?r.continue():r.abort())
 await ctx.route('**/api/gallery',r=>r.fulfill({json:[{id:751,category:'kuchnia',src:'/design/2-1200.webp',alt:'Zdjęcie QA',project:null}]}))
 await ctx.addInitScript(()=>localStorage.setItem('viki.inspirations.1',JSON.stringify({f751:{requestNote:'Blat do zapytania QA'}})))
 const page=await ctx.newPage();await page.goto('/#contact')
 const shortcut=page.getByRole('button',{name:'Zobacz zapisane inspiracje (1)'}),details=page.locator('#inquiry-details')
 await shortcut.waitFor();assert.equal(await details.evaluate(x=>x.open),false)
 await shortcut.tap();
 const album=page.getByRole('dialog',{name:'Kolekcja inspiracji'})
 await album.getByRole('button',{name:'Zapytaj o zapisane'}).tap()
 await page.locator('#v-selection').getByText('Notatka: Blat do zapytania QA').waitFor()
 await shortcut.waitFor({state:'hidden'})
 assert.equal(await details.evaluate(x=>x.open),false)
 await ctx.close()
 console.log('PASS Kontakt: zapisane inspiracje dostępne bez rozwijania szczegółów')
}finally{await browser?.close();server.kill()}
