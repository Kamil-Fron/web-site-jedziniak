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
 env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-inquiry-inspirations-')),
  VIKI_LOCAL_PASSWORD:password,VIKI_PORT:'0',VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']
})
let browser
try{
 const baseURL=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const ctx=await browser.newContext({baseURL,viewport:{width:390,height:844},reducedMotion:'reduce'})
 const visitors=await browser.newContext({baseURL,viewport:{width:390,height:844},reducedMotion:'reduce'})
 const api=ctx.request,headers={Origin:baseURL}
 assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 const page=await visitors.newPage(),errors=[]
 page.setDefaultTimeout(7500)
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/#contact')
 const saved={},fixtures=[]
 for(const [category,color,like,note] of [['kuchnia','#436137','Układ','Pierwsza notatka QA'],['salon','#bc874e','Blat, Uchwyty','Druga notatka QA'],['lazienka','#464d71','Oświetlenie','Trzecia notatka QA']]){
  const png=await page.evaluate(color=>{
   const c=document.createElement('canvas');c.width=640;c.height=450
   const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,640,450)
   return c.toDataURL('image/png').split(',')[1]
  },color)
  const r=await api.post('/api/upload',{headers,multipart:{category,images:{name:'demo.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')}}})
  assert.equal(r.status(),201)
  const [a]=await r.json();const key='f'+a.id
  fixtures.push({...a,key,like,note});saved[key]={like,note}
 }
 await page.evaluate(saved=>localStorage.setItem('viki.inspirations.1',JSON.stringify(saved)),saved)
 await page.reload()
 const menu=page.locator('.vm-heart'),album=page.getByRole('dialog',{name:'Kolekcja inspiracji'})
 const form=page.locator('.contact-form'),selection=form.locator('#v-selection'),message=form.locator('[name=message]')
 const list=()=>selection.locator('li span').allTextContents()
 const open=()=>menu.click()
 const close=()=>album.getByRole('button',{name:'Zamknij',exact:true}).click()
 const pick=async title=>{
  await album.locator('article').filter({has:page.getByText(title,{exact:true})}).getByRole('checkbox',{name:'Dołącz do zapytania'}).check()
  await album.getByRole('button',{name:'Zapytaj o wybrane'}).click()
  await album.waitFor({state:'hidden'})
 }
 const consent=form.locator('#share-notes')
 await message.fill('Mam już wybrane inspiracje i chcę zachować cały opis.')
 await page.evaluate(()=>window.documentMarker='still-here')
 await open()
 await album.getByText('Kuchnia',{exact:true}).waitFor()
 const firstCard=album.locator('article').filter({has:page.getByText('Kuchnia',{exact:true})})
 const firstPicker=firstCard.locator('.fav-notes summary')
 const albumSize=()=>album.evaluate(e=>{const r=e.getBoundingClientRect();return [r.y,r.width,r.height]})
 const before=await albumSize()
 await firstPicker.click()
 const popover=firstCard.locator('[popover]:popover-open')
 await popover.waitFor()
 assert.deepEqual(await albumSize(),before)
 assert.equal(await album.locator('[popover]:popover-open').count(),1)
 await popover.getByRole('button',{name:'Zamknij listę detali'}).click()
 await popover.waitFor({state:'hidden'})
 const nextCard=album.locator('article').filter({has:page.getByText('Salon',{exact:true})})
 await nextCard.locator('.fav-notes summary').click()
 await nextCard.locator('[popover]:popover-open').waitFor()
 assert.equal(await firstCard.locator('[popover]:popover-open').count(),0)
 await nextCard.getByRole('button',{name:'Zamknij listę detali'}).click()
 assert.equal(await firstCard.getByRole('textbox',{name:'Notatka do zapytania'}).inputValue(),'')
 await firstCard.getByRole('textbox',{name:'Notatka do zapytania'}).fill('Nowa notatka z albumu')
 await close()
 await open();await pick('Kuchnia')
 await selection.getByText('Kuchnia',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia'])
 assert.equal(await page.evaluate(()=>window.documentMarker),'still-here')
 assert.match(await message.inputValue(),/zachować cały opis/)
 assert.equal(await consent.isChecked(),false)
 await open();await album.getByText('Salon',{exact:true}).waitFor()
 assert.equal(await album.getByText('Kuchnia',{exact:true}).count(),0)
 await pick('Salon')
 await selection.getByText('Salon',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 assert.match(await message.inputValue(),/zachować cały opis/)
 await open();await album.getByText('Łazienka',{exact:true}).waitFor()
 assert.equal(await album.locator('article').count(),1)
 await album.getByRole('button',{name:'Usuń',exact:true}).click()
 await album.getByText('Brak nowych inspiracji do dołączenia.',{exact:false}).waitFor()
 await close()
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 await selection.getByText('Salon',{exact:true}).waitFor()
 const edit=selection.locator('details').first()
 await selection.getByText('Notatka: Nowa notatka z albumu',{exact:true}).waitFor()
 await selection.locator('summary[aria-label="Edytuj inspirację: Kuchnia"]').click()
 const kitchen=selection.getByRole('group',{name:'Detale inspiracji: Kuchnia'})
 await kitchen.getByRole('checkbox',{name:'Układ',exact:true}).uncheck()
 await kitchen.getByRole('checkbox',{name:'Oświetlenie',exact:true}).check()
 await edit.getByRole('textbox',{name:'Notatka do zapytania'}).fill('Notatka poprawiona w formularzu')
 await edit.getByRole('button',{name:'Zapisz zmiany'}).click()
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem('viki.inspirations.1'))[key].like,fixtures[0].key),'Układ')
 await page.evaluate(key=>{
  const data=JSON.parse(localStorage.getItem('viki.inspirations.1'));delete data[key];
  localStorage.setItem('viki.inspirations.1',JSON.stringify(data));
  dispatchEvent(new Event('viki-saved'));
 },fixtures[0].key)
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 await selection.getByRole('button',{name:'Usuń: Salon'}).click()
 assert.deepEqual(await list(),['Kuchnia'])
 await open();await album.getByText('Salon',{exact:true}).waitFor()
 await album.getByRole('textbox',{name:'Notatka do zapytania'}).fill('Notatka do usunięcia')
 await album.getByRole('button',{name:'Zapytaj o zapisane'}).click()
 await selection.getByText('Salon',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 assert.match(await message.inputValue(),/zachować cały opis/)
 await selection.getByText('Notatka: Notatka do usunięcia',{exact:true}).waitFor()
 await selection.locator('summary[aria-label="Edytuj inspirację: Salon"]').click()
 await selection.getByRole('button',{name:'Usuń notatkę',exact:true}).click()
 assert.equal(await selection.getByText('Notatka: Notatka do usunięcia',{exact:true}).count(),0)
 await page.reload()
 await selection.getByText('Salon',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 assert.equal(await consent.isChecked(),false)
 await consent.check()
 await message.fill('Próbna wiadomość o dwóch inspiracjach.')
 await form.locator('[name=name]').fill('QA szkic inspiracji')
 await form.locator('[name=email]').fill('qa-inspiracje@example.invalid')
 const sent=page.waitForResponse(r=>r.url().endsWith('/api/v2/inquiry')&&r.request().method()==='POST')
 await form.getByRole('button',{name:/Wyślij zapytanie/}).click()
 assert.equal((await sent).status(),201)
 await selection.waitFor({state:'hidden'})
 const entries=await (await api.get('/api/admin/inquiries-v2')).json()
 const lead=entries.find(x=>x.name==='QA szkic inspiracji')
 assert.ok(lead)
 assert.deepEqual(lead.inspirations.map(({id,note,like})=>({id,note,like})),fixtures.slice(0,2).map(({id,like},i)=>({id,note:i===0?'Notatka poprawiona w formularzu':'',like:i===0?'Oświetlenie':like})))
 await open();await album.getByText('Salon',{exact:true}).waitFor()
 const legacy=await visitors.request.post('/api/v2/inquiry',{headers,multipart:{
  requestId:randomUUID(),name:'QA stara wersja',email:'qa-stara@example.invalid',message:'Test starszego formularza z niedozwoloną notatką.',
  preference:'email',kind:'project',inspirations:JSON.stringify([{id:fixtures[0].id,whole:false,note:'NIE PRZEKAZUJ',like:'Układ'}])
 }})
 assert.equal(legacy.status(),201)
 const old=(await (await api.get('/api/admin/inquiries-v2')).json()).find(x=>x.name==='QA stara wersja')
 assert.equal(old.inspirations[0].note,'');assert.equal(old.inspirations[0].like,'Układ')
 assert.deepEqual(errors,[])
 console.log('OK Inspiracje w zapytaniu · dopisywanie, filtrowanie, usuwanie tylko w formularzu, niezmienny tekst, zapis kopii, zgoda, odświeżenie i wysyłka')
}finally{
 await browser?.close()
 server.kill()
}
