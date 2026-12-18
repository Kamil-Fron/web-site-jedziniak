import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
const password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{
 env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-album-')),
  VIKI_LOCAL_PASSWORD:password,VIKI_PORT:'0',VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']
})
let browser
try{
 const baseURL=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const ctx=await browser.newContext({baseURL,viewport:{width:1440,height:950},reducedMotion:'reduce'})
 const visitors=await browser.newContext({baseURL,viewport:{width:1440,height:950},reducedMotion:'reduce'})
 const api=ctx.request,headers={Origin:baseURL}
 assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 const page=await visitors.newPage(),errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 let loads=0
 page.on('request',req=>{if(new URL(req.url()).pathname==='/api/gallery')loads++})
 await page.goto('/#contact')
 const menu=page.locator('.vm-heart'),album=page.getByRole('dialog',{name:'Kolekcja inspiracji'})
 const before=page.url()
 await menu.click()
 await album.getByText('Zapisz zdjęcie sercem', {exact:false}).waitFor()
 assert.equal(page.url(),before);assert.equal(loads,0)
 await page.keyboard.press('Escape')
 await album.waitFor({state:'hidden'})
 assert.ok(await menu.evaluate(e=>document.activeElement===e))
 const png=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=450
  const p=canvas.getContext('2d');p.fillStyle='#58402c';p.fillRect(0,0,640,450);p.fillStyle='white';p.fillText('TEST',32,50)
  return canvas.toDataURL('image/png').split(',')[1]
 })
 const r=await api.post('/api/upload',{headers,multipart:{category:'kuchnia',destination:'new',title:'Kuchnia album QA',images:{name:'demo.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')}}})
 assert.equal(r.status(),201)
 const [photo]=await r.json()
 const raw=await (await api.get('/api/gallery?mode=full')).json()
 const p=raw.find(x=>x.id===photo.id)
 const publish=await api.post('/api/admin/projects',{headers,data:{id:p.project.id,revision:p.project.revision,category:'kuchnia',title:'Kuchnia album QA',published:true,ids:[photo.id]}})
 assert.equal(publish.status(),200)
 const path='/realizacje/'+p.project.slug
 await page.goto(path)
 await page.locator('[data-save-project]').click()
 await page.getByRole('link',{name:'Moje inspiracje (1)'}).waitFor()
 await menu.press('Enter')
 await album.getByText('Kuchnia album QA').waitFor()
 assert.equal(new URL(page.url()).pathname,path)
 await album.getByRole('textbox',{name:'Notatka do zapytania'}).fill('To jest prywatny komentarz')
 await album.getByRole('button',{name:'Zamknij',exact:true}).click()
 assert.ok(await menu.evaluate(e=>document.activeElement===e))
 // Formularz i album współdzielą jedno pobranie od wejścia na stronę kontaktu.
 const initialLoads=loads
 await page.goto('/#contact')
 await page.locator('textarea[name=message]').fill('Mój nieukończony formularz')
 const contactURL=page.url()
 await menu.click()
 await album.getByRole('textbox',{name:'Notatka do zapytania'}).waitFor()
 assert.equal(await album.getByRole('textbox',{name:'Notatka do zapytania'}).inputValue(),'To jest prywatny komentarz')
 assert.equal(loads,initialLoads+1)
 await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async data=>window.shareResult=data}))
 await album.getByRole('button',{name:'Udostępnij bez notatek'}).click()
 const link=await page.evaluate(()=>window.shareResult.url)
 assert.match(link,/#kolekcja=p[a-z0-9-]+$/)
 assert.ok(!link.includes('komentarz'))
 await page.keyboard.press('Escape')
 await album.waitFor({state:'hidden'})
 assert.equal(page.url(),contactURL)
 assert.equal(await page.locator('textarea[name=message]').inputValue(),'Mój nieukończony formularz')
 for(const route of ['/galeria.html?kategoria=kuchnia','/kuchnia.html','/wizytowka.html']){
  await page.setViewportSize({width:390,height:844})
  await page.goto(route)
  const before=page.url()
  await menu.click()
  await album.getByText('Kuchnia album QA').waitFor()
  assert.equal(page.url(),before)
  assert.ok(await album.evaluate(d=>d.getBoundingClientRect().width<=innerWidth))
  assert.equal(await page.locator('dialog.v-collection').count(),1)
  await album.getByRole('button',{name:'Zamknij',exact:true}).click()
  await album.waitFor({state:'hidden'})
 }
 await page.goto('/galeria.html#moje-inspiracje')
 await album.getByText('Kuchnia album QA').waitFor()
 await page.keyboard.press('Escape')
 const recipient=await browser.newPage({baseURL})
 await recipient.goto(link)
 await recipient.getByRole('dialog',{name:'Kolekcja inspiracji'}).getByText('Kuchnia album QA').waitFor()
 assert.equal(await recipient.locator('.v-collection textarea').count(),0)
 await recipient.close()
 await page.goto(path)
 await menu.click()
 await album.getByRole('button',{name:'Usuń',exact:true}).click()
 await album.getByText('Zapisz zdjęcie sercem',{exact:false}).waitFor()
 await album.getByRole('button',{name:'Zamknij',exact:true}).click()
 assert.equal(await page.locator('[data-save-project]').getAttribute('aria-pressed'),'false')
 assert.deepEqual(errors,[])
 console.log('OK Wspólny album · główna, Kontakt, galeria, kategoria, realizacja, wizytówka; stan formularza, prywatne notatki, format udostępnienia, pusty album i powrót fokusu')
}finally{
 await browser?.close()
 server.kill()
}
