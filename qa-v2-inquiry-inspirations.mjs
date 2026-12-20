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
  fixtures.push({...a,key,like,note,png});saved[key]={like,note}
 }
 await page.evaluate(saved=>localStorage.setItem('viki.inspirations.1',JSON.stringify(saved)),{[fixtures[0].key]:saved[fixtures[0].key]})
 await page.reload()
 const menu=page.locator('.vm-heart'),album=page.getByRole('dialog',{name:'Kolekcja inspiracji'})
 const form=page.locator('.contact-form'),selection=form.locator('#v-selection'),message=form.locator('[name=message]')
 const list=()=>selection.locator('li span').allTextContents()
 const open=()=>menu.click()
 const close=()=>album.getByRole('button',{name:'Zamknij',exact:true}).click()
 const pick=async()=>{
  await album.getByRole('button',{name:'Zapytaj o zapisane'}).click()
  await album.waitFor({state:'hidden'})
 }
 const record=key=>page.evaluate(key=>JSON.parse(localStorage.getItem('viki.inspirations.1'))[key],key)
 const consent=form.locator('#share-notes')
 await message.fill('Mam już wybrane inspiracje i chcę zachować cały opis.')
 await page.evaluate(()=>window.documentMarker='still-here')
 await open()
 await album.getByText('Kuchnia',{exact:true}).waitFor()
 const firstCard=album.locator('article').filter({has:page.getByText('Kuchnia',{exact:true})})
 assert.equal(await album.locator('.fav-notes summary, article input[type=checkbox]').count(),0)
 assert.equal(await firstCard.getByRole('textbox',{name:'Notatka do zapytania'}).inputValue(),'')
 await firstCard.getByRole('textbox',{name:'Notatka do zapytania'}).fill('Nowa notatka z albumu')
 await close()
 await open();await pick()
 await selection.getByText('Kuchnia',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia'])
 assert.equal(await page.evaluate(()=>window.documentMarker),'still-here')
 assert.match(await message.inputValue(),/zachować cały opis/)
 assert.equal(await consent.isChecked(),false)
 await page.evaluate(extra=>{
  const data=JSON.parse(localStorage.getItem('viki.inspirations.1'));localStorage.setItem('viki.inspirations.1',JSON.stringify({...data,...extra}))
 },Object.fromEntries(fixtures.slice(1).map(({key})=>[key,saved[key]])))
 await open();await album.getByText('Salon',{exact:true}).waitFor()
 assert.equal(await album.getByText('Kuchnia',{exact:true}).count(),0)
 const bath=album.locator('article').filter({has:page.getByText('Łazienka',{exact:true})})
 await bath.getByRole('button',{name:'Usuń',exact:true}).click()
 assert.deepEqual(await list(),['Kuchnia'])
 await pick()
 await selection.getByText('Salon',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 assert.match(await message.inputValue(),/zachować cały opis/)
 await open();await album.getByText('Brak nowych inspiracji do dołączenia.',{exact:false}).waitFor()
 await close()
 const edit=selection.locator('.inquiry-inspiration-editor').first()
 await selection.getByText('Notatka: Nowa notatka z albumu',{exact:true}).waitFor()
 const pencil=selection.getByRole('button',{name:'Edytuj notatkę: Kuchnia'})
 const trash=selection.getByRole('button',{name:'Usuń: Kuchnia'})
 assert.equal(await edit.locator('img[src]').count(),0)
 assert.equal(await pencil.innerText(),'');assert.equal(await trash.innerText(),'')
 assert.equal(await pencil.locator('svg').count(),1);assert.equal(await trash.locator('svg').count(),1)
 await pencil.focus();await page.keyboard.press('Enter')
 assert.equal(await pencil.getAttribute('aria-expanded'),'true')
 const preview=edit.locator('img')
 assert.equal(await preview.getAttribute('src'),fixtures[0].src+'?size=small')
 await page.waitForFunction(()=>document.querySelector('.inquiry-inspiration-editor:not([hidden]) img')?.naturalWidth>0)
 assert(await preview.isVisible());
 const previewLink=edit.getByRole('link',{name:/Otwórz zdjęcie/});
 assert.equal(await previewLink.getAttribute('href'),'/galeria.html?foto='+fixtures[0].id);
 assert.equal(await previewLink.getAttribute('target'),'_blank');
 assert.equal(await edit.getByRole('button',{name:'Zapisz notatkę'}).innerText(),'');
 assert.equal(await edit.getByRole('button',{name:'Anuluj edycję'}).innerText(),'');
 assert.equal(await edit.getByText('Aby usunąć samą notatkę',{exact:false}).count(),0);
 await edit.getByRole('textbox',{name:'Notatka do zapytania'}).fill('Niezapisany tekst')
 await edit.getByRole('button',{name:'Anuluj edycję'}).click()
 assert.equal((await record(fixtures[0].key)).requestNote,'Nowa notatka z albumu')
 await pencil.click();
 assert.equal(await edit.getByRole('textbox',{name:'Notatka do zapytania'}).inputValue(),'Nowa notatka z albumu')
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await edit.getByRole('textbox',{name:'Notatka do zapytania'}).fill('Notatka poprawiona w formularzu')
 await edit.getByRole('button',{name:'Zapisz notatkę'}).click()
 await selection.getByText('Notatka: Notatka poprawiona w formularzu',{exact:true}).waitFor()
 assert.equal(await pencil.getAttribute('aria-expanded'),'false')
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 assert.deepEqual(await record(fixtures[0].key),{
  like:'Układ',note:fixtures[0].note,requestNote:'Notatka poprawiona w formularzu'
 })
 await selection.getByRole('button',{name:'Usuń: Kuchnia'}).click()
 await open()
 await album.getByText('Kuchnia',{exact:true}).waitFor()
 assert.equal(await album.getByRole('textbox',{name:'Notatka do zapytania'}).inputValue(),'Notatka poprawiona w formularzu')
 await pick()
 await selection.getByText('Kuchnia',{exact:true}).waitFor()
 await page.evaluate(key=>{
  const data=JSON.parse(localStorage.getItem('viki.inspirations.1'));delete data[key];
  localStorage.setItem('viki.inspirations.1',JSON.stringify(data));
  dispatchEvent(new Event('viki-saved'));
 },fixtures[0].key)
 assert.deepEqual(await list(),['Salon','Kuchnia'])
 await selection.getByRole('button',{name:'Edytuj notatkę: Kuchnia'}).click()
 await selection.getByRole('textbox',{name:'Notatka do zapytania'}).fill('Notatka poprawiona w formularzu')
 await selection.getByRole('button',{name:'Zapisz notatkę',exact:true}).click()
 assert.equal(await record(fixtures[0].key),undefined)
 await selection.getByRole('button',{name:'Usuń: Salon'}).click()
 assert.deepEqual(await list(),['Kuchnia'])
 await open();await album.getByText('Salon',{exact:true}).waitFor()
 await album.getByRole('textbox',{name:'Notatka do zapytania'}).fill('Notatka do usunięcia')
 await album.getByRole('button',{name:'Zapytaj o zapisane'}).click()
 await selection.getByText('Salon',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 assert.match(await message.inputValue(),/zachować cały opis/)
 await selection.getByText('Notatka: Notatka do usunięcia',{exact:true}).waitFor()
 await selection.getByRole('button',{name:'Edytuj notatkę: Salon'}).click()
 assert.equal(await selection.locator('.inquiry-inspiration-editor:not([hidden]) img').getAttribute('src'),fixtures[1].src+'?size=small')
 await selection.getByRole('textbox',{name:'Notatka do zapytania'}).fill('')
 await selection.getByRole('button',{name:'Zapisz notatkę',exact:true}).click()
 assert.equal(await selection.getByText('Notatka: Notatka do usunięcia',{exact:true}).count(),0)
 assert.equal((await record(fixtures[1].key)).requestNote,'')
 await page.reload()
 await selection.getByText('Salon',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia','Salon'])
 assert.equal(await consent.isChecked(),false)
 const formValues={message:'Próbna wiadomość: proszę zachować wszystkie dane po przejściu do galerii.',name:'QA szkic inspiracji',email:'qa-inspiracje@example.invalid',phone:'000000079',category:'szafa',town:'Testowo',dimensions:'120 x 240 cm',requested:'Wiosną'};
 await form.locator('#inquiry-details summary').click()
 for(const [key,value] of Object.entries(formValues)){
  const field=form.locator('[name='+key+']')
  if(key==='category')await field.selectOption(value);else await field.fill(value)
 }
 const photoField=form.locator('[name=photos]');
 await photoField.setInputFiles({name:'szkic.png',mimeType:'image/png',buffer:Buffer.from(fixtures[0].png,'base64')})
 await form.getByText('Zdjęcia zachowane w tym szkicu.').waitFor()
 const assertDraft=async()=>{
  for(const [key,value] of Object.entries(formValues))assert.equal(await form.locator('[name='+key+']').inputValue(),value,key)
  assert(await form.locator('#inquiry-details').evaluate(d=>d.open))
  assert.equal(await photoField.evaluate(f=>f.files.length),1)
 }
 await page.goto('/galeria.html')
 await page.evaluate(key=>{
  const data=JSON.parse(localStorage.getItem('viki.inspirations.1'));data[key]={requestNote:'Nowe ujęcie po powrocie'};
  localStorage.setItem('viki.inspirations.1',JSON.stringify(data))
 },fixtures[2].key)
 await open();await album.getByText('Łazienka',{exact:true}).waitFor()
 await album.getByRole('button',{name:'Zapytaj o zapisane'}).click()
 await selection.getByText('Łazienka',{exact:true}).waitFor()
 assert.deepEqual(await list(),['Kuchnia','Salon','Łazienka'])
 await assertDraft()
 await page.reload()
 await selection.getByText('Łazienka',{exact:true}).waitFor()
 await assertDraft()
 const isolatedPage=await visitors.newPage()
 await isolatedPage.goto('/#contact')
 assert.equal(await isolatedPage.locator('.contact-form [name=name]').inputValue(),'')
 assert.equal(await isolatedPage.locator('.contact-form [name=message]').inputValue(),'')
 await isolatedPage.close()
 const sent=page.waitForResponse(r=>r.url().endsWith('/api/v2/inquiry')&&r.request().method()==='POST')
 await form.getByRole('button',{name:/Wyślij zapytanie/}).click()
 assert.equal((await sent).status(),201)
 await selection.waitFor({state:'hidden'})
 const entries=await (await api.get('/api/admin/inquiries-v2')).json()
 const lead=entries.find(x=>x.name==='QA szkic inspiracji')
 assert.ok(lead)
 assert.deepEqual(lead.inspirations.map(({id,note,like})=>({id,note,like})),fixtures.slice(0,3).map(({id},i)=>({id,note:['Notatka poprawiona w formularzu','','Nowe ujęcie po powrocie'][i],like:''})))
 assert.equal(lead.email,formValues.email);assert.equal(lead.phone,formValues.phone);assert.equal(lead.category,formValues.category)
 assert.equal(lead.town,formValues.town);assert.equal(lead.dimensions,formValues.dimensions);assert.equal(lead.requested,formValues.requested);assert.equal(lead.files.length,1)
 await page.reload()
 for(const key of Object.keys(formValues))assert.equal(await form.locator('[name='+key+']').inputValue(),'',key)
 assert.equal(await photoField.evaluate(f=>f.files.length),0)
 assert(await selection.isHidden())
 await open();await album.getByText('Salon',{exact:true}).waitFor()
 const legacy=await visitors.request.post('/api/v2/inquiry',{headers,multipart:{
  requestId:randomUUID(),name:'QA stara wersja',email:'qa-stara@example.invalid',message:'Test starszego formularza z niedozwoloną notatką.',
  preference:'email',kind:'project',inspirations:JSON.stringify([{id:fixtures[0].id,whole:false,note:'NIE PRZEKAZUJ',like:'Układ'}])
 }})
 assert.equal(legacy.status(),201)
 const old=(await (await api.get('/api/admin/inquiries-v2')).json()).find(x=>x.name==='QA stara wersja')
 assert.equal(old.inspirations[0].note,'');assert.equal(old.inspirations[0].like,'Układ')
 // A framed photo and the whole project are distinct inquiry inspirations.
 await album.getByRole('button',{name:'Zamknij',exact:true}).click()
 const projectPhotos=new FormData()
 for(const [key,value] of Object.entries({category:'kuchnia',destination:'new',title:'Kuchnia lightbox QA'}))projectPhotos.append(key,value)
 const shotImages=await page.evaluate(()=>['#624033','#7a955a'].map(color=>{
  const c=document.createElement('canvas');c.width=640;c.height=450
  const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,640,450)
  return c.toDataURL('image/png').split(',')[1]
 }))
 shotImages.forEach((png,i)=>projectPhotos.append('images',new Blob([Buffer.from(png,'base64')],{type:'image/png'}),'ujecie-'+i+'.png'))
 const projectUpload=await api.post('/api/upload',{headers,multipart:projectPhotos})
 assert.equal(projectUpload.status(),201)
 const projectImages=await projectUpload.json()
 assert.equal(projectImages.length,2)
 const draft=(await (await api.get('/api/gallery?mode=full')).json()).find(x=>x.id===projectImages[0].id).project
 const published=await api.post('/api/admin/projects',{headers,data:{
  id:draft.id,revision:draft.revision,category:'kuchnia',title:'Kuchnia lightbox QA',published:true,ids:projectImages.map(x=>x.id)
 }})
 assert.equal(published.status(),200)
 await page.goto('/galeria.html?realizacja='+draft.slug)
 const viewer=page.locator('.studio-lightbox')
 const cta=viewer.getByRole('link',{name:'Zapytaj o podobne meble',exact:true})
 await cta.waitFor()
 const firstHref=await cta.getAttribute('href')
 await viewer.getByRole('button',{name:'Następne zdjęcie'}).click()
 const shot=projectImages[1]
 await viewer.locator('[data-save="f'+shot.id+'"]').click()
 const shotNote='Testowe ryflowanie drugiego ujęcia'
 await viewer.getByRole('textbox',{name:'Notatka do zapytania'}).fill(shotNote)
 assert.equal(await cta.getAttribute('href'),'/index.html?wybor=f'+shot.id+'#contact')
 assert.equal(firstHref,'/index.html?wybor=f'+projectImages[0].id+'#contact')
 await cta.click()
 await selection.getByText('Notatka: '+shotNote,{exact:true}).waitFor()
 await form.locator('[name=message]').fill('Proszę o zabudowę z detalem z drugiego zdjęcia.')
 await form.locator('[name=name]').fill('QA lightbox zdjęcie')
 await form.locator('[name=email]').fill('qa-lightbox@example.invalid')
 const sentShot=page.waitForResponse(r=>r.url().endsWith('/api/v2/inquiry')&&r.request().method()==='POST')
 await form.getByRole('button',{name:/Wyślij zapytanie/}).click()
 assert.equal((await sentShot).status(),201)
 const shotLead=(await (await api.get('/api/admin/inquiries-v2')).json()).find(x=>x.name==='QA lightbox zdjęcie')
 assert.deepEqual(shotLead.inspirations.map(({id,note,whole})=>({id,note,whole})),[{id:shot.id,note:shotNote,whole:false}])
 await page.goto('/realizacje/'+draft.slug)
 assert.equal(await page.getByRole('link',{name:'Zapytaj o podobne meble',exact:true}).getAttribute('href'),'/index.html?wybor=p'+draft.slug+'#contact')
 console.log('OK Lightbox: drugie zdjęcie, jego notatka w zapytaniu, osobny link do całego projektu')

 assert.deepEqual(errors,[])
 console.log('OK Inspiracje w zapytaniu · dopisywanie, filtrowanie, usuwanie tylko w formularzu, niezmienny tekst, zachowanie wszystkich pól i zdjęcia po powrocie i odświeżeniu, osobna karta, czyszczenie po wysłaniu')
}finally{
 await browser?.close()
 server.kill()
}
