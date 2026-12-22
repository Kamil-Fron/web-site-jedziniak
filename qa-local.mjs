import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,mkdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
export const sizes=[[360,800],[390,844],[430,932],[768,1024],[1366,768],[1920,1080]]
const dir=mkdtempSync('.qa-local-'),password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome',headless:true})
const before=process.argv.includes('--before'),prefix=dir+'/'+(before?'przed':'po')
console.log(prefix)
const ctx=await browser.newContext({baseURL:base})
await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
const errors=[]
ctx.on('page',p=>{p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000)})
const page=await ctx.newPage(), admin=await ctx.newPage()
const api=ctx.request,headers={Origin:base}
assert.equal((await api.get('/api/gallery?mode=full')).status(),401)
assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
await page.goto('/')
await admin.goto('/admin/dashboard.html#galeria')
const files=[]
for(const color of ['#886540','#245440','#bdb8ae']){
 const buffer=await page.evaluate(color=>{
 const c=document.createElement('canvas');c.width=800;c.height=500
 const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,800,500)
 g.fillStyle='#fffc';g.font='34px Georgia';g.fillText('VIKI   /   TEST',280,250)
 return c.toDataURL().split(',')[1]
 },color)
 files.push({name:'test'+files.length+'.png',mimeType:'image/png',buffer:Buffer.from(buffer,'base64')})
}
if(!before)await admin.getByRole('button',{name:'Dodaj zdjęcia',exact:true}).click()
await admin.selectOption('#upload-category','kuchnia')
if(!before)await admin.selectOption('#destination','new')
await admin.setInputFiles('#upload-form input[type=file]',files)
if(!before){
 const firstPhoto=admin.locator('#preview > div').first()
 await firstPhoto.locator('summary').click()
 await firstPhoto.getByRole('button',{name:'Obróć',exact:true}).click()
 assert.equal(await admin.locator('#preview canvas').count(),files.length)
 await admin.waitForFunction(name=>{
  const canvas=document.querySelector('#preview canvas')
  return canvas?.getAttribute('aria-label')===name && canvas.height>canvas.width
 },files[0].name)
}
await admin.locator('#upload-form button[type=submit]').click()
await admin.waitForSelector(before?'#gallery-list .photo':'#gallery-list .portfolio-project')
if(!before)await (await import('./qa-flow.mjs')).default({base,page,admin,api,headers,files,prefix,ctx,sizes})
await page.goto('/galeria.html')
await page.locator('.studio-photos button').first().click()
const home=await ctx.newPage()
await home.goto('/')
for(const [width,height] of sizes){
 for(const [name,p] of Object.entries({home,admin,gallery:page})){
 await p.setViewportSize({width,height})
 await p.waitForTimeout(100)
 await p.screenshot({path:prefix+'-'+name+width+'.png'})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow '+width)
 }
}
if(!before&&base.startsWith('http://127.0.0.1:')){
 await admin.bringToFront()
 // Odizolowana sprawa, bez wysyłek i bez dostępu do danych TEST V2.
 {
  const id=crypto.randomUUID();
  const response=await api.post('/api/admin/manual',{headers,data:{id,source:'Telefon',phone:'000000079',category:'kuchnia',name:'KartaQA',town:'Miejscowość QA',message:'Kuchnia QA. '+ 'Przykładowy opis. '.repeat(14).trim()}});
  assert.equal(response.status(),201);
  await admin.goto('/admin/dashboard.html#pulpit');
  await admin.reload();
  await admin.getByRole('button',{name:'Tablica',exact:true}).click();
  await admin.locator('.command-card').filter({hasText:'KartaQA'}).click();
  const drawer=admin.locator('.case-drawer');
  const act=name=>drawer.getByRole('button',{name,exact:true}).click();
  const field=name=>drawer.locator('[name='+name+']');
  const steps=drawer.getByRole('list',{name:'Postęp współpracy'});
  const checkStep=async name=>{
   await steps.waitFor();
   assert.deepEqual(await steps.getByRole('listitem').allTextContents(),['Kontakt','Pomiar','Wycena','Montaż','Koniec']);
   assert.equal(await steps.locator('[aria-current=step]').textContent(),name);
   assert.equal(await steps.getByRole('button').count(),0);
   assert(await drawer.getByText('Następny krok',{exact:true}).isVisible());
   assert(await drawer.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  };
  async function save(expected){
   await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'});
   const done=admin.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/inquiries-v2'));
   await drawer.locator('[data-save-work]').click();
   assert.equal((await done).status(),200);
   await drawer.getByText('Zapisano zmiany.').waitFor();
   assert.equal(await field('status').inputValue(),expected);
   assert.equal(await drawer.evaluate(d=>d.scrollTop),0);
   const [item]=await (await api.get('/api/admin/inquiries-v2?lead='+id)).json();
   assert.equal(item.status,expected);
   await checkStep(({'Do kontaktu':'Kontakt','W trakcie rozmowy':'Kontakt','Umówiony pomiar':'Pomiar','Przygotowywana wycena':'Wycena','Wysłana wycena':'Wycena','W realizacji':'Montaż','Zakończone':'Koniec','Zamknięte':'Koniec'})[expected]);
  }
  const original=admin.viewportSize();
  await admin.setViewportSize({width:360,height:800});
  await checkStep('Kontakt');
  await admin.setViewportSize({width:1366,height:850});
  await drawer.locator('.case-badge').waitFor();
  assert.equal(await field('status').inputValue(),'W trakcie rozmowy');
  await checkStep('Kontakt');
  await admin.mouse.click(100,300);
  await drawer.waitFor({state:'detached'});
  await admin.locator('.command-card').filter({hasText:'KartaQA'}).click();
  await act('Notatka');await field('notes').fill('Niezapisana');
  admin.once('dialog',d=>d.dismiss());
  await admin.mouse.click(100,300);
  assert.equal(await field('notes').inputValue(),'Niezapisana');
  admin.once('dialog',d=>d.accept());
  await admin.mouse.click(100,300);
  await drawer.waitFor({state:'detached'});
  await admin.setViewportSize(original);
  await admin.locator('.command-card').filter({hasText:'KartaQA'}).click();
  await checkStep('Kontakt');
  const home=drawer.locator('.case-home'),summary=home.locator('.case-summary');
  const history=home.getByRole('region',{name:'Historia kontaktu'});
  assert.equal(await home.locator(':scope > :first-child').getAttribute('aria-label'),'Postęp współpracy');
  assert.match(await summary.locator('p').textContent(),/Przykładowy opis\.$/);
  assert.equal(await summary.locator('h3').count(),0);
  assert.equal(await summary.evaluate(s=>s.previousElementSibling.textContent),'Kuchnie · Miejscowość QA');
  assert.deepEqual(await home.locator('.case-option strong').allTextContents(),['Pomiar','Wycena','Montaż']);
  assert(await history.isVisible());
  assert(await history.evaluate(h=>!h.nextElementSibling));
  assert.equal(await drawer.getByRole('button',{name:'Napisz',exact:true}).count(),0);
  assert.equal(await drawer.getByRole('link',{name:'Zadzwoń',exact:true}).getAttribute('href'),'tel:000000079');
  await act('KartaQA');
  await drawer.getByRole('heading',{name:'Dane klienta i sprawy'}).waitFor();
  await act('← Wstecz');
  await act('Zapytanie i materiały');
  await drawer.getByRole('heading',{name:'Zapytanie i materiały'}).waitFor();
  await act('← Wstecz');
  await admin.setViewportSize({width:320,height:680});
  await drawer.evaluate(d=>{d.scrollTop=d.scrollHeight});
  assert(await drawer.evaluate(d=>d.scrollTop>0));
  const reminder=drawer.getByRole('button',{name:'Przypomnienie',exact:true});
  assert((await reminder.boundingBox()).y<70);
  await act('Notatka');await field('notes').fill('Jeszcze nie zapisano');
  admin.once('dialog',d=>d.dismiss());await reminder.click();
  assert.equal(await field('notes').inputValue(),'Jeszcze nie zapisano');
  admin.once('dialog',d=>d.accept());await reminder.click();
  await drawer.getByRole('heading',{name:'Przypomnienie',exact:true}).waitFor();
  assert.equal(await field('reminder').inputValue(),'');
  const checkReminderWidth=async()=>{
   const size=await drawer.evaluate(d=>({scroll:d.scrollWidth,client:d.clientWidth,header:d.querySelector('.case-head').scrollWidth}));
   assert(size.scroll<=size.client+1,`Karta przypomnienia 320 px: ${JSON.stringify(size)}`);
  };
  await checkReminderWidth();
  // Sprawdź również klasyczny pasek przewijania i szersze metryki fontu systemowego.
  const narrowWidth=await admin.addStyleTag({content:`
   .case-drawer{scrollbar-gutter:stable}
   .case-drawer::-webkit-scrollbar{width:17px}
   .case-head button.secondary{letter-spacing:.07em}
  `});
  await checkReminderWidth();
  await narrowWidth.evaluate(style=>style.remove());
  await admin.setViewportSize(original);
  await act('← Wstecz');
  await act('Przypomnienie');await drawer.locator('[data-reminder-all-day]').check();await drawer.locator('[data-reminder-when]').fill('2027-07-14');await save('W trakcie rozmowy');
  await act('Rozmowa');await field('contact').fill('Pomiar w sobotę');await save('W trakcie rozmowy');
  await act('Umów pomiar');await field('day').fill('2027-07-17');await field('time').fill('10:30');await save('Umówiony pomiar');
  await drawer.locator('.case-option').filter({hasText:'Pomiar'}).click();
  await field('state').selectOption('Odwołany');await save('Umówiony pomiar');
  await drawer.getByRole('heading',{name:'Pomiar odwołany'}).waitFor();
  await act('Umów ponownie');
  assert.equal(await field('day').inputValue(),'');
  assert.equal(await field('time').inputValue(),'');
  await drawer.getByRole('button',{name:'Zapisz pomiar'}).click();
  assert.equal(await field('day').evaluate(d=>d.validity.valueMissing),true);
  assert.equal((await (await api.get('/api/admin/inquiries-v2?lead='+id)).json())[0].meeting.state,'Odwołany');
  await field('day').fill('2027-07-19');await field('time').fill('11:30');await save('Umówiony pomiar');
  await drawer.locator('.case-reminder').click();assert.equal(await drawer.locator('[data-reminder-when]').inputValue(),'2027-07-14');assert(await drawer.locator('[data-reminder-all-day]').isChecked());await drawer.locator('[data-reminder-all-day]').uncheck();await drawer.locator('[data-reminder-when]').fill('2027-07-14T08:15');await save('Umówiony pomiar');
  const studio=async()=> (await (await api.get('/api/admin/studio')).json()).tasks.find(x=>x.id===id);
  const booked=await studio();
  assert.equal(booked.day,'2027-07-19');
  assert.equal(booked.time,'11:30');
  assert.equal(booked.state,'');
  assert.deepEqual(booked.installs,[]);
  assert.equal(booked.reminderTime,'08:15');
  await act('Notatka');await field('notes').fill('Blat');await save('Umówiony pomiar');
  await act('Pomiar wykonany');await save('Przygotowywana wycena');
  for(const [action,status] of [['Wycena i wysyłka','Wysłana wycena'],['Zapisz decyzję','W realizacji']]){
   await act(action);await drawer.getByLabel('Decyzja klienta').selectOption(status);await save(status);
  }
  await drawer.locator('.case-option').filter({hasText:'Montaż'}).click();
  await field('installDay').fill('2027-07-22');await field('installTime').fill('09:15');
  await save('W realizacji');
  assert.equal((await studio()).installs[0].date,'2027-07-22');
  await act('Zakończ montaż');await save('Zakończone');
  const toast=drawer.locator('.case-head .case-notice');
  assert(await toast.isVisible());
  assert.equal(await drawer.locator('.case-home .case-notice').count(),0);
  assert.equal(await toast.evaluate(n=>getComputedStyle(n).position),'absolute');
  await admin.setViewportSize({width:320,height:680});
  const compact=await toast.boundingBox();
  assert(compact.x>=0&&compact.x+compact.width<=320&&compact.y<105);
  await admin.setViewportSize(original);
  admin.once('dialog',d=>d.accept());await act('Cofnij');
  await drawer.getByText('Przywrócono poprzednie pola sprawy.').waitFor();
  assert.equal(await field('status').inputValue(),'W realizacji');
  await checkStep('Montaż');
  await act('Rozmowa');await field('contact').fill('Nowy wpis');await save('W realizacji');
  assert(await history.getByText('Rozmowa · Nowy wpis').isVisible());
  await act('Rozmowa');await drawer.locator('.case-page').getByText('Nowy wpis',{exact:true}).waitFor();
  await act('← Wstecz');
  const statusRequest=admin.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/inquiries-v2'));
  await field('status').selectOption('Zamknięte');
  assert.equal((await statusRequest).status(),200);
  await drawer.getByText('Zapisano zmiany.').waitFor();
  assert.equal(await field('status').inputValue(),'Zamknięte');
  assert.equal(await drawer.locator('[data-save-work]:visible').count(),0);
  assert.equal(await drawer.evaluate(d=>d.scrollTop),0);
  assert(await history.getByText('Status · Zamknięte',{exact:true}).isVisible());
  const links=drawer.locator('.case-links'),locationWithToast=await links.boundingBox();
  await toast.waitFor({state:'hidden',timeout:14500});
  assert.equal((await links.boundingBox()).y,locationWithToast.y);
  assert.equal(await drawer.getByRole('button',{name:'Cofnij',exact:true}).count(),0);
  await act('Przejdź do historii');
  assert(await drawer.evaluate(d=>d.scrollTop>0));
  assert.equal((await (await api.get('/api/admin/inquiries-v2?lead='+id)).json())[0].status,'Zamknięte');
  await admin.route('**/api/admin/inquiries-v2',r=>r.fulfill({status:409,json:{error:'Konflikt zapisu QA'}}),{times:1});
  await field('status').selectOption('Nowe');
  await drawer.getByRole('alert').filter({hasText:'Konflikt zapisu QA'}).waitFor();
  assert.equal(await field('status').inputValue(),'Zamknięte');
  await admin.keyboard.press('Escape');
  await drawer.waitFor({state:'detached'});
  await admin.getByRole('button',{name:'Kalendarz',exact:true}).click();
  await admin.getByLabel('Data kalendarza').fill('2027-07-01');
  await admin.locator('.cal-day[data-date="2027-07-22"]').click();
  await admin.locator('.cal-agenda .type-1').filter({hasText:'KartaQA'}).click();
  await drawer.locator('.case-next').waitFor();
  await drawer.locator('.case-option').filter({hasText:'Montaż'}).click();
  await drawer.locator('.case-install-list .case-option').first().click();
  await field('installState').selectOption('Odwołany');await save('Zamknięte');
  assert.equal((await studio()).installState,'Odwołany');
  await admin.keyboard.press('Escape');
  await drawer.waitFor({state:'detached'});
  const emailId=crypto.randomUUID();
  const guest=await browser.newContext({baseURL:base});
  const emailInquiry=await guest.request.post('/api/v2/inquiry',{headers,multipart:{requestId:emailId,name:'EmailQA',email:'kontakt@example.invalid',message:'Czy wykonujecie szafy na wymiar?'}});
  assert.equal(emailInquiry.status(),201);
  await admin.reload();
  await admin.getByRole('button',{name:'Tablica',exact:true}).click();
  const emailCase=admin.locator('.command-card').filter({hasText:'EmailQA'});
  const readLead=async id=>(await (await api.get('/api/admin/inquiries-v2?lead='+id)).json())[0];
  const markApi='/api/admin/inquiries-v2/opened';
  const manual=await readLead(id);
  assert.equal((await (await api.post(markApi,{headers,data:{id}})).json()).changed,false);
  assert.equal((await readLead(id)).revision,manual.revision);
  assert.equal((await readLead(emailId)).status,null);
  await admin.route('**'+markApi,r=>r.fulfill({status:503,json:{error:'Próba nieudana QA'}}),{times:1});
  await emailCase.click();
  await drawer.getByText('Nie udało się automatycznie zmienić statusu.',{exact:true}).waitFor();
  assert.equal(await field('status').inputValue(),'Nowe');
  await act('Zamknij ×');await drawer.waitFor({state:'detached'});
  await emailCase.click();
  await drawer.getByRole('button',{name:'Napisz',exact:true}).waitFor();
  assert.equal(await field('status').inputValue(),'Do kontaktu');
  const opened=await readLead(emailId);
  assert.equal(opened.history.filter(h=>h.reason==='opened').length,1);
  assert.equal((await (await api.post(markApi,{headers,data:{id:emailId}})).json()).changed,false);
  assert.equal((await readLead(emailId)).revision,opened.revision);
  assert.equal(await drawer.getByRole('link',{name:'Zadzwoń',exact:true}).count(),0);
  await act('Napisz');await drawer.getByLabel('Treść odpowiedzi').waitFor();
  const mailBlocked=drawer.locator('.case-mail-blocked[role="alert"]');
  await mailBlocked.waitFor({state:'visible'});
  assert(await drawer.getByRole('button',{name:'Wyślij'}).isDisabled());
  assert(await mailBlocked.isVisible());
  assert.equal((await readLead(emailId)).status,'Do kontaktu');
  await act('← Wstecz');
  const changedBack=admin.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/inquiries-v2'));
  await field('status').selectOption('Nowe');
  assert.equal((await changedBack).status(),200);
  await drawer.getByText('Zapisano zmiany.').waitFor();
  await act('Zamknij ×');await drawer.waitFor({state:'detached'});
  await emailCase.click();await drawer.getByRole('button',{name:'Napisz',exact:true}).waitFor();
  assert.equal(await field('status').inputValue(),'Nowe');
  assert.equal((await readLead(emailId)).history.filter(h=>h.reason==='opened').length,1);
  await act('Zamknij ×');await drawer.waitFor({state:'detached'});
  const raceId=crypto.randomUUID();
  const raceLead=await guest.request.post('/api/v2/inquiry',{headers,multipart:{requestId:raceId,name:'OtwarcieQA',email:'kontakt@example.invalid',message:'Test jednoczesnego otwarcia w dwóch kartach.'}});
  assert.equal(raceLead.status(),201);
  assert.equal((await guest.request.post(markApi,{headers,data:{id:raceId}})).status(),401);
  const together=await Promise.all([1,2].map(async()=>await (await api.post(markApi,{headers,data:{id:raceId}})).json()));
  assert.equal(together.filter(x=>x.changed).length,1);
  assert.equal((await readLead(raceId)).history.filter(h=>h.reason==='opened').length,1);
  const newWeb=crypto.randomUUID(),newManual=crypto.randomUUID();
  // Add a synthetic row with the same initial state as a submitted form.
  const TestDB=(await import('node:sqlite')).DatabaseSync,fixture=new TestDB(dir+'/test.sqlite');
  fixture.prepare("INSERT INTO lead_v2 VALUES(?,?,'MontażWebQA','kontakt@example.invalid','','kuchnia','Testowy wpis z formularza','pending')").run(newWeb,Date.now());
  fixture.close();
  assert.equal((await api.post('/api/admin/manual',{headers,data:{id:newManual,name:'MontażRęcznyQA',phone:'000000515',source:'Telefon',message:'Sprawa dodana ręcznie na etapie montażu'}})).status(),201);
  await admin.reload();
  await admin.getByRole('button',{name:'Kalendarz',exact:true}).click();
  const day=admin.getByLabel('Data kalendarza');
  const begin=async(id,date)=>{
   await day.fill(date);
   const term=admin.getByRole('button',{name:'+ Termin',exact:true});
   if(await term.getAttribute('aria-expanded')==='false')await term.click();
   await admin.getByRole('combobox',{name:'Rodzaj terminu'}).selectOption({label:'Montaż'});
   await admin.getByLabel('Montaż na wybrany dzień').selectOption(id);
   await admin.getByRole('button',{name:'Przygotuj montaż'}).click();
   await drawer.getByRole('heading',{name:'Dodaj montaż',exact:true}).waitFor();
   assert.equal(await field('installDay').inputValue(),date);
   assert.equal(await field('installTime').inputValue(),'');
  };
  const saveVisit=async(id,time)=>{
   await field('installTime').fill(time);
   await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'});
   await drawer.getByRole('button',{name:'Zapisz montaż',exact:true}).click();
   await drawer.getByText('Zapisano zmiany.').waitFor();
   assert.equal((await readLead(id)).status,'W realizacji');
   await checkStep('Montaż');
   await act('Zamknij ×');await drawer.waitFor({state:'detached'});
   await admin.waitForSelector('.cal-top');
  };
  await begin(newWeb,'2027-08-03');
  assert.equal((await readLead(newWeb)).status,null);
  await act('Zamknij ×');await drawer.waitFor({state:'detached'});
  assert.equal((await readLead(newWeb)).status,null);
  await begin(newWeb,'2027-08-03');await saveVisit(newWeb,'08:00');
  let web=await readLead(newWeb);
  assert.equal(web.meeting.date,'');
  assert.deepEqual(web.history.map(x=>x.status),['W realizacji']);
  const first=web.meeting.installs[0].id;
  await begin(newWeb,'2027-08-03');
  await field('installTime').fill('09:00');
  await drawer.getByRole('alert').filter({hasText:'Terminy się pokrywają'}).waitFor();
  await saveVisit(newWeb,'14:00');
  web=await readLead(newWeb);
  assert.deepEqual(web.meeting.installs.map(v=>[v.date,v.time]),[['2027-08-03','08:00'],['2027-08-03','14:00']]);
  assert.equal(web.meeting.installs[0].id,first);
  await begin(newManual,'2027-08-04');await saveVisit(newManual,'11:00');
  assert.deepEqual((await readLead(newManual)).history.map(x=>x.status),['W trakcie rozmowy','W realizacji']);
  await day.fill('2027-08-03');
  const appointments=admin.locator('.cal-agenda .type-1').filter({hasText:'MontażWebQA'});
  assert.equal(await appointments.count(),2);
  await appointments.filter({hasText:'14:00'}).click();
  await drawer.locator('.case-home').waitFor();
  await drawer.getByRole('button',{name:'Przesuń montaż 2027-08-03 14:00',exact:true}).click();
  await field('installTime').waitFor({state:'visible'});
  assert.equal(await field('installTime').inputValue(),'14:00');
  await field('installDay').fill('2027-08-05');await saveVisit(newWeb,'15:00');
  web=await readLead(newWeb);
  assert.deepEqual(web.meeting.installs.map(v=>[v.date,v.time]),[['2027-08-03','08:00'],['2027-08-05','15:00']]);
  const legacy={id:newWeb,revision:web.revision,status:web.status,notes:'Zapis starszego formularza',archived:false,reminder:web.reminder,meeting:{...web.meeting}};
  delete legacy.meeting.installs;delete legacy.meeting.install;
  assert.equal((await api.put('/api/admin/inquiries-v2',{headers,data:legacy})).status(),200);
  assert.deepEqual((await readLead(newWeb)).meeting.installs,web.meeting.installs);
  await day.fill('2027-08-03');await appointments.filter({hasText:'08:00'}).click();
  await drawer.locator('.case-home').waitFor();
  await drawer.getByRole('button',{name:'Przesuń montaż 2027-08-03 08:00',exact:true}).click();
  await field('installState').selectOption('Wykonany');await saveVisit(newWeb,'08:00');
  assert.equal((await readLead(newWeb)).meeting.installs[1].state,'');
  await day.fill('2027-08-05');await appointments.filter({hasText:'15:00'}).click();
  await drawer.locator('.case-home').waitFor();
  await drawer.getByRole('button',{name:'Przesuń montaż 2027-08-05 15:00',exact:true}).click();
  await field('installState').selectOption('Wykonany');
  await drawer.getByRole('button',{name:'Zapisz montaż',exact:true}).click();
  await drawer.getByText('Zapisano zmiany.').waitFor();
  assert.equal((await readLead(newWeb)).status,'Zakończone');
  await checkStep('Koniec');
  await act('Zamknij ×');await drawer.waitFor({state:'detached'});
  console.log('OK several fitting visits: inbox and manual jump, calendar append, conflict, edit, legacy save, final visit');
  await guest.close();
  console.log('OK karta: układ, przypomnienie, kanały kontaktu, historia, status od razu, błąd zapisu, cofnięcie i kalendarz');
 }
 const {DatabaseSync}=await import('node:sqlite')
 const db=new DatabaseSync(dir+'/test.sqlite')
 db.exec('BEGIN')
 for(let i=0;i<205;i++){
  db.prepare("INSERT INTO lead_v2 VALUES(?,10,'GrupaQA','','','','Wpis','manual')").run(randomUUID())
  db.prepare("INSERT INTO inbox(name,email,message) VALUES('GrupaQA','','Historia')").run()
 }
 const quickCases={new:randomUUID(),contact:randomUUID(),archived:randomUUID()};
 for(const [key,name] of [['new','FiltryQA Nowe'],['contact','FiltryQA Kontakt'],['archived','FiltryQA Archiwum']]){
  db.prepare("INSERT INTO lead_v2 VALUES(?,? ,?,'','','','Przykład filtra','pending')").run(quickCases[key],Date.now(),name);
 }
 for(const [key,status,archived] of [['contact','Do kontaktu',0],['archived','Zamknięte',1]]){
  db.prepare("INSERT INTO lead_work VALUES(?,1,?,'','','{}',?,'[]')").run(quickCases[key],status,archived);
 }
 db.exec('COMMIT')
 db.close()
 await admin.goto('/admin/dashboard.html#zgloszenia')
 const legacyMore=admin.getByRole('button',{name:'Wczytaj starsze wiadomości z dawnego formularza'});
 await legacyMore.click()
 await admin.locator('.inbox-results > details.entry').nth(199).waitFor({state:'attached'})
 await legacyMore.click()
 await legacyMore.waitFor({state:'hidden'})
 assert.equal(await admin.locator('.inbox-results > details.entry').count(),205)
 await admin.getByPlaceholder('Szukaj w zgłoszeniach').fill('GrupaQA')
 admin.once('dialog',d=>d.accept())
 const pending=admin.waitForEvent('download')
 await admin.getByText('Eksport danych',{exact:true}).click()
 await admin.getByText('Eksport CSV ze wszystkich stron').click()
 const content=await (await import('node:fs/promises')).readFile(await (await pending).path(),'utf8')
 assert.equal(content.split('GrupaQA').length-1,410)
 console.log('OK CSV 205 + 205, filtered')
 await admin.setViewportSize({width:320,height:680});
 const quick=admin.getByRole('group',{name:'Szybkie filtry zapytań'});
 const filter=name=>quick.getByRole('button',{name,exact:true});
 const row=key=>admin.locator(`#inbox article[data-lead="${quickCases[key]}"]`);
 const search=admin.getByRole('searchbox',{name:'Szukaj w zgłoszeniach'});
 const select=admin.getByRole('combobox',{name:'Filtr statusu'});
 await search.fill('FiltryQA');
 await filter('Nowe').focus();
 await admin.keyboard.press('Enter');
 assert.equal(await filter('Nowe').getAttribute('aria-pressed'),'true');
 if(await select.isHidden())await admin.locator('.inbox-options summary').click();
 assert.equal(await select.inputValue(),'Nowe');
 assert(await row('new').isVisible());
 assert(await row('contact').isHidden());
 const phoneCard=row('new').getByRole('button',{name:/Otwórz sprawę/});
 assert((await phoneCard.boundingBox()).height>=44);
 assert.equal(await row('new').locator('.work-form').count(),0);
 await phoneCard.press('Enter');
 const inboxDrawer=admin.getByRole('dialog',{name:'Karta klienta'});
 await inboxDrawer.getByRole('button',{name:'FiltryQA Nowe'}).waitFor();
 assert(await inboxDrawer.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 await inboxDrawer.getByRole('button',{name:'Zamknij ×'}).click();
 await row('new').waitFor({state:'hidden'});
 await search.and(admin.locator(':focus')).waitFor();
 await select.selectOption('Do kontaktu');
 assert.equal(await filter('Do kontaktu').getAttribute('aria-pressed'),'true');
 assert(await row('contact').isVisible());
 assert(await row('new').isVisible());
 await filter('Archiwum').click();
 assert(await row('archived').isVisible());
 assert(await row('contact').isHidden());
 await row('archived').getByRole('button',{name:/Otwórz sprawę/}).click();
 await row('archived').getByText('Archiwizuj', {exact:true}).waitFor();
 assert.equal(await inboxDrawer.count(),0);
 await search.fill('nie ma wyniku QA');
 assert(await admin.getByText('Brak wyników w tym widoku.',{exact:false}).isVisible());
 await admin.getByRole('button',{name:'Wyczyść filtry'}).click();
 assert.equal(await search.inputValue(),'');
 assert.equal(await filter('Aktywne').getAttribute('aria-pressed'),'true');
 assert(await row('new').isVisible());
 assert(await row('archived').isHidden());
 assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log('OK szybkie filtry zapytań: klawiatura, status, archiwum, reset i szerokość 320 px')
 await admin.setViewportSize({width:360,height:800})
 await admin.goto('/admin/dashboard.html')
 await admin.waitForSelector('#overview .command-bar')
 assert(await admin.isHidden('#guide'))
 await admin.click('#guide-open')
 await admin.click('#guide-close')
 assert(await admin.isHidden('#guide'))
 await admin.click('#guide-open')
 await admin.click('#guide-next')
 await admin.waitForSelector('#zgloszenia:not([hidden])')
 await admin.click('#guide-prev')
 await admin.waitForSelector('#pulpit:not([hidden])')
 for(const [panel,target] of [['pulpit','.desk-count[data-filter=new]'],['zgloszenia','#manual-case summary'],['galeria','#upload-category'],['publikacje','#save-draft'],['opinie','#review-form input'],['statystyki','#period'],['ustawienia','#settings-form [name=availability]']]){
  await admin.waitForSelector('#'+panel+':not([hidden])')
  await admin.click('#guide-show')
  await admin.locator(target).first().and(admin.locator('.guide-target:focus')).waitFor()
  assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),panel)
  await admin.click('#guide-resume')
  assert.equal(await admin.locator('.guide-target').count(),0)
  await admin.click('#guide-next')
 }
 assert(await admin.isHidden('#guide'))
 console.log('OK samouczek 7 kroków, pominięcie, ponowne otwarcie, powrót i zakończenie')
}
assert.deepEqual(errors,[])
console.log('OK')
}finally{await browser?.close();server.kill()}
