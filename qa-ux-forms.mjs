import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'

const dir=mkdtempSync(join(tmpdir(),'viki-ux-forms-')),password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome',headless:true})
 const admin=await browser.newContext({baseURL:base}), guest=await browser.newContext({baseURL:base,viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 await guest.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
 const page=await guest.newPage(),api=admin.request,headers={Origin:base},endpoint='/api/admin/inquiries-v2'
 page.setDefaultTimeout(10000)
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
 await page.goto('/')
 await page.getByRole('link',{name:'Porozmawiajmy',exact:true}).first().tap()
 await page.waitForURL(/#contact$/)
 const form=page.locator('.viki-form'), submit=form.getByRole('button',{name:'Wyślij zapytanie'}), message=form.locator('textarea[name=message]')
 const openDetails=form.locator('#inquiry-details > summary')
 const posted=async n=>(await (await api.get(endpoint)).json()).find(x=>x.name===n)
 const sizes=[320,390,430,768,1366]
 for(const width of sizes){
  await page.setViewportSize({width,height:844})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width)
 }
 await page.setViewportSize({width:390,height:844})
 assert(await message.isVisible());assert(await form.locator('[name=photos]').isHidden())
 assert.equal(await form.locator('textarea:required,input:required,select:required').count(),2)
 assert(await form.locator('[name=phone]').isVisible());assert(await form.locator('[name=email]').isVisible())
 assert.equal(await form.locator('[name=kind]').count(),0)
 await message.fill('          ');await submit.click()
 assert(await message.evaluate(el=>el===document.activeElement&&el.getAttribute('aria-invalid')==='true'))
 assert(await form.locator('#name-error').isVisible())
 const short='Czy wykonujecie szafę pod skosem?'
 await message.fill(short);await form.locator('[name=name]').fill('QA krótkie')
 await submit.click();await form.locator('#inquiry-contact-error').filter({hasText:'Podaj telefon lub adres e-mail.'}).waitFor()
 assert.equal(await posted('QA krótkie'),undefined)
 assert(await form.locator('[name=phone]:focus').count())
 await form.locator('[name=email]').fill('krotkie@example.invalid')
 // Simulate a dropped confirmation. Retry uses the same ID and writes exactly once.
 let firstBody
 await page.route('**/api/v2/inquiry',async r=>{
  firstBody=r.request().postData()
  await r.fetch()
  await r.abort('failed')
 },{times:1})
 await submit.click()
 await form.getByText('Brak potwierdzenia zapisu.',{exact:false}).waitFor()
 const first=(await posted('QA krótkie')).id
 assert(firstBody.includes(first));assert.equal(await message.inputValue(),short)
 await page.reload();assert.equal(await message.inputValue(),short)
 assert.equal(await form.locator('[name=email]').inputValue(),'krotkie@example.invalid')
 await submit.click()
 await form.getByText('Zapytanie zostało zapisane.',{exact:false}).waitFor()
 const simple=await posted('QA krótkie')
 assert.equal(simple.id,first);assert.equal(simple.kind,null);assert.equal(simple.email,'krotkie@example.invalid')
 assert.equal(simple.message,short);assert.equal(simple.files.length,0);assert.equal(simple.inspirations.length,0)
 assert.equal((await (await api.get(endpoint)).json()).filter(x=>x.name==='QA krótkie').length,1)
 console.log('PASS krótka wiadomość: telefon lub e-mail, bez dodatkowego wyboru; utracona odpowiedź, zachowana treść i ponowienie bez duplikatu')

 const file=async(color,i)=>({
  name:'qa'+i+'.png',mimeType:'image/png',
  buffer:Buffer.from(await page.evaluate(color=>{
   const c=document.createElement('canvas');c.width=640;c.height=380;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,c.width,c.height);g.fillStyle='#eee';g.font='20px sans-serif';g.fillText('SYNTETYCZNY TEST',50,50);return c.toDataURL('image/png').split(',')[1]
  },color),'base64')
 })
 const files=await Promise.all(['#123456','#987654','#334455','#556677'].map(file))
 const img=v=>({name:v.name,mimeType:v.mimeType,buffer:v.buffer})
 assert.equal((await api.post('/api/upload',{headers,multipart:{category:'kuchnia',destination:'new',title:'Kuchnia QA',images:img(files[0])}})).status(),201)
 assert.equal((await api.post('/api/upload',{headers,multipart:{category:'salon',images:img(files[1])}})).status(),201)
 const repoPhotos=await (await api.get('/api/gallery?mode=full')).json(),p=repoPhotos.find(x=>x.project), standalone=repoPhotos.find(x=>!x.project)
 assert.equal((await api.post('/api/admin/projects',{headers,data:{id:p.project.id,revision:p.project.revision,category:'kuchnia',title:'Kuchnia QA',summary:'Przykład syntetyczny z uchwytami i wyspą.',published:true,ids:[p.id]}})).status(),200)
 await page.evaluate(({slug,photo})=>localStorage.setItem('viki.inspirations.1',JSON.stringify({['p'+slug]:{like:'Blat',note:'Prywatna notatka QA'},['f'+photo]:{like:'Układ',note:'Notatka drugiego zdjęcia QA'}})),{slug:p.project.slug,photo:standalone.id})
 const href='/?wybor=p'+p.project.slug+'#contact'
 await page.goto(href)
 const selection=form.locator('#v-selection'),consent=form.locator('#share-notes')
 await selection.getByText('Kuchnia QA',{exact:true}).waitFor()
 assert(await consent.isVisible());assert(!await consent.isChecked());assert(await form.locator('[name=photos]').isHidden())
 assert.equal(await form.locator('[name=category]').inputValue(),'kuchnia')
 await selection.getByRole('button',{name:'Usuń: Kuchnia QA'}).click()
 assert(await selection.isHidden());assert(!new URL(page.url()).searchParams.has('wybor'))
 assert.equal(await form.locator('[name=category]').inputValue(),'')
 await page.goto(href)
 await selection.getByText('Kuchnia QA',{exact:true}).waitFor()
 await message.fill('Czy można wykorzystać podobny blat?')
 await form.locator('[name=name]').fill('QA bez notatek');await form.locator('[name=email]').fill('bez@example.invalid')
 await form.locator('[name=phone]').fill('000000009')
 await form.locator('[name=preference]').selectOption('phone')
 await page.reload()
 await selection.getByText('Kuchnia QA',{exact:true}).waitFor()
 assert.equal(await form.locator('[name=preference]').inputValue(),'phone')
 await submit.click();await form.getByText('Zapytanie zostało zapisane.',{exact:false}).waitFor()
 const privateOptOut=await posted('QA bez notatek')
 assert.equal(privateOptOut.preference,'phone')
 assert.equal(privateOptOut.kind,'project');assert.equal(privateOptOut.inspirations[0].title,'Kuchnia QA')
 assert.equal(privateOptOut.inspirations[0].note,'');assert.equal(privateOptOut.inspirations[0].like,'')
 console.log('PASS projekt dołączony bez dodatkowego kroku, usuwalny jednym kliknięciem; brak zgody nie wysyła notatek')

 await page.setViewportSize({width:1366,height:900})
 await page.goto(href);await selection.getByText('Kuchnia QA',{exact:true}).waitFor()
 await page.locator('.vm-nav .vm-plan').click()
 await page.waitForURL(/#zaplanuj$/)
 await openDetails.and(page.locator(':focus')).waitFor()
 assert(await form.locator('[name=photos]').isVisible())
 assert(await openDetails.evaluate(el=>!!(el.compareDocumentPosition(el.closest('form').elements.message)&Node.DOCUMENT_POSITION_FOLLOWING)))
 const rich='Proszę o wycenę kuchni z dużym blatem roboczym i ukrytym gniazdem. Potrzebuję miejsca na sprzęt w zabudowie i jednej wysokiej szafy. Chcę zachować wolne przejście przy drzwiach. W załączniku są wyłącznie wygenerowane szkice testowe.'
 await message.fill(rich);await form.locator('[name=name]').fill('QA rozbudowane')
 await form.locator('[name=phone]').fill('abc')
 await submit.click();await form.locator('#inquiry-contact-error').filter({hasText:'Wpisz poprawny numer telefonu.'}).waitFor()
 await form.locator('[name=phone]').fill('000000000')
 assert(await form.locator('[name=email]').isEnabled());assert(await form.locator('[name=phone]').isVisible())
 await form.locator('[name=town]').fill('Testowo')
 await form.locator('[name=dimensions]').fill('360 × 240 × 270 cm')
 await form.locator('[name=requested]').fill('Wiosną')
 const fav=form.locator('#inquiry-favorites')
 await fav.getByRole('checkbox',{name:'Salon',exact:true}).click()
 await selection.getByText('Salon',{exact:true}).waitFor()
 await consent.check()
 const photos=form.locator('[name=photos]'),photoDraft=form.locator('#inquiry-photo-draft');
 const mail=form.locator('[name=email]');
 await mail.fill('a@b');
 await submit.click();
 await form.locator('#inquiry-contact-error').getByText(/Wpisz poprawny adres e-mail/).waitFor();
 assert.equal(await mail.getAttribute('aria-invalid'),'true');
 assert.equal(await posted('QA rozbudowane'),undefined);
 await mail.fill('');
 await photos.setInputFiles(files[0]);
 await photoDraft.getByText('Zdjęcia zachowane w tym szkicu.').waitFor();
 const snapshot=await page.evaluate(()=>sessionStorage.getItem('viki.inquiry.photos.1'));
 await page.evaluate(()=>{
  HTMLCanvasElement.prototype.toBlob=()=>{};
 });
 await photos.setInputFiles(files[1]);
 assert.equal(await photos.evaluate(n=>n.files.length),2);
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('viki.inquiry.photos.1')),snapshot);
 assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('viki.inquiry.form.1')).photoUnsaved),true);
 let prompted=false;
 page.once('dialog',async d=>{prompted=d.type()==='beforeunload';await d.accept()});
 await page.reload();
 assert(prompted,'przerwane przygotowanie ostrzega przed opuszczeniem');
 await photoDraft.getByText(/Przywrócono ostatni zapis/).waitFor();
 assert.equal(await photos.evaluate(n=>n.files.length),1);
 await photos.setInputFiles(files.slice(1,3));
 await photoDraft.getByText('Zdjęcia zachowane w tym szkicu.').waitFor();
 assert.equal(await photos.evaluate(n=>n.files.length),3);
 await photos.setInputFiles(files[3]);
 assert.equal(await photos.evaluate(n=>n.files.length),3);
 await photoDraft.getByText(/maksymalnie 3 zdjęcia/).waitFor();
 assert.equal(await posted('QA rozbudowane'),undefined);
 await page.setViewportSize({width:320,height:780})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await openDetails.click()
 assert.match(await openDetails.innerText(),/Testowo.*360 × 240 × 270 cm.*3 zdjęcia/)
 assert(await photos.isHidden());assert(await photoDraft.getByText(/maksymalnie 3 zdjęcia/).isVisible());
 await submit.click();await form.getByText('Zapytanie zostało zapisane.',{exact:false}).waitFor()
 const result=await posted('QA rozbudowane')
 assert.equal(result.kind,'project');assert.equal(result.category,'kuchnia');assert.equal(result.phone,'000000000');assert.equal(result.email,'')
 assert.equal(result.town,'Testowo');assert.equal(result.dimensions,'360 × 240 × 270 cm');assert.equal(result.requested,'Wiosną');assert.equal(result.message,rich)
 assert.equal(result.files.length,3);assert.equal(result.inspirations.length,2)
 assert.deepEqual(result.inspirations.map(x=>[x.note,x.like]),[['','Blat'],['','Układ']])
 assert.equal(result.notify_status,'not_configured')
 for(const id of result.files){
  const href=endpoint+'/'+result.id+'/'+id
  assert.equal((await guest.request.get(href)).status(),401)
  const response=await api.get(href);assert.equal(response.status(),200);assert.equal(response.headers()['content-type'],'image/jpeg')
 }
 assert.deepEqual(errors,[])
 console.log('PASS rozbudowane: kategoria, miejscowość, wymiary, termin, telefon zamiast e-maila, 2 inspiracje ze świadomą zgodą, limit 3 i prywatny dostęp do zdjęć')
 // Odczyt w prawdziwej karcie klienta, nie tylko przez API.
 await admin.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
 const desk=await admin.newPage()
 desk.setDefaultTimeout(10000)
 desk.on('pageerror',e=>errors.push(e.message))
 await desk.goto('/admin/dashboard.html#zgloszenia')
 for(const lead of [simple,privateOptOut,result]){
  const row=desk.locator('#inbox article[data-lead="'+lead.id+'"]')
  await row.getByRole('button',{name:/Otwórz sprawę/}).click()
  const card=desk.getByRole('dialog',{name:'Karta klienta'})
  await card.locator('.case-next .case-contact-primary').waitFor()
  assert.equal(await card.locator('.case-next .case-contact-primary').textContent(),lead.preference==='phone'?'Zadzwoń':'Napisz e-mail')
  for(const value of [lead.email,lead.phone].filter(Boolean))assert((await card.locator('.case-next').innerText()).includes(value))
  await card.getByRole('button',{name:'Zapytanie i materiały'}).click()
  const info=card.locator('.case-info')
  await info.waitFor()
  for(const value of [lead.message,lead.dimensions,lead.requested].filter(Boolean))assert((await info.innerText()).includes(value))
  assert.equal(await info.locator('.case-inspiration').count(),lead.inspirations.length)
  assert.equal(await info.getByRole('link',{name:/Pobierz zdjęcie/}).count(),lead.files.length)
  await card.getByRole('button',{name:'Zamknij ×'}).click()
  await card.waitFor({state:'detached'})
 }
 assert.deepEqual(errors,[])
 console.log('PASS panel Piotrka: lista zgłoszeń, karty klienta, kontakt, wiadomości, wymiary, termin, inspiracje i zdjęcia')
}finally{await browser?.close();server.kill()}
