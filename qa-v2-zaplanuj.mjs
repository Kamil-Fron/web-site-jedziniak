import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium,devices} from 'playwright'
const dir=mkdtempSync(join(tmpdir(),'viki-plan-audit-'))
const srv=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:randomUUID(),VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const baseURL=(await once(srv.stdout,'data'))[0].toString().trim().split(' ')[1]
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 for(const option of [{width:390,height:844},{width:1366,height:900}]){
  for(const withDraft of [false,true]){
   const c=await browser.newContext({...option.width<500?devices['iPhone 13']:{},viewport:option,baseURL,reducedMotion:'reduce'})
   await c.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
   const p=await c.newPage();p.setDefaultTimeout(7500)
   if(withDraft){await p.goto('/#contact');await p.locator('#contact [name=name]').fill('Klara Test');await p.locator('#contact [name=message]').fill('To jest testowy szkic bez wysyłania.')}
   if(!withDraft){await p.goto('/#contact');assert.equal(await p.locator('#inquiry-details').evaluate(d=>d.open),false)}
   await p.goto('/galeria.html')
   if(option.width<500)await p.locator('.vm-menu').tap()
   const plan=p.getByRole('link',{name:/Zaplanuj meble/}).filter({visible:true}).first()
   await plan.click()
   await p.waitForURL(/#zaplanuj/)
   await p.waitForLoadState('domcontentloaded')
   const actual=await p.locator('#inquiry-details').evaluate(d=>d.open)
   const draft=withDraft?await p.locator('#contact [name=name]').inputValue():'';
   assert.equal(actual,true,`Zaplanuj meble: ${option.width}px, szkic: ${withDraft}`)
   await p.waitForFunction(()=>{const s=document.querySelector('#inquiry-details summary'),r=s.getBoundingClientRect();return s===document.activeElement&&r.top>=0&&r.bottom<=innerHeight});
   if(withDraft){assert.equal(draft,'Klara Test');assert.equal(await p.locator('#contact [name=message]').inputValue(),'To jest testowy szkic bez wysyłania.')}
   console.log('OK: galeria → Zaplanuj meble, szerokość',option.width,'szkic',withDraft)
   await c.close()
  }
 }
}finally{await browser?.close();srv.kill()}
