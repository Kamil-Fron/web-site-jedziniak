import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium,devices} from 'playwright'

const dir=mkdtempSync(join(tmpdir(),'viki-cal-workflow-')),password=randomUUID()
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
 const studio0=await (await api.get('/api/admin/studio')).json(),today=studio0.today
 const shift=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10)
 let seq=200
 async function seedLead(name,status,meeting={},reminder=''){
  const id=randomUUID()
  assert.equal((await api.post('/api/admin/manual',{headers,data:{id,name,phone:'000000'+(++seq),source:'Telefon',message:'Syntetyczna sprawa kalendarza '+name}})).status(),201)
  const [lead]=await (await api.get('/api/admin/inquiries-v2?lead='+id)).json()
  const r=await api.put('/api/admin/inquiries-v2',{headers,data:{id,revision:lead.revision,status,notes:'',reminder,archived:false,meeting:{date:'',time:'',town:'Miejscowość QA',address:'',description:'',duration:60,installs:[],...meeting}}})
  assert.equal(r.status(),200,await r.text())
  return id
 }
 const visit=(date,time,note,state='')=>({id:randomUUID(),date,time,note,state,address:'Ulica Montażowa 1',minutes:120})
 const measureId=await seedLead('PomiarDzisQA','Umówiony pomiar',{date:today,time:'09:00',address:'Ulica Pomiarowa 2',description:'Pomiar kuchni'})
 const installId=await seedLead('MontazDzisQA','W realizacji',{installs:[visit(today,'11:30','Montaż główny'),visit(shift(2),'13:00','Montaż drugi')]})
 const remTodayId=await seedLead('PrzypDzisQA','W trakcie rozmowy',{reminderTime:'14:00'},today)
 const remLaterId=await seedLead('PrzypPozniejQA','W trakcie rozmowy',{reminderTime:'15:30'},shift(3))
 const upcomingId=await seedLead('NadchodzacyQA','Umówiony pomiar',{date:shift(4),time:'10:15',address:'Ulica Przyszła 5'})
 await seed.close()

 for(const width of [390,1366]){
  const context=await browser.newContext({...(width<500?devices['iPhone 13']:{}),viewport:{width,height:844},baseURL,reducedMotion:'reduce'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
  const p=await context.newPage()
  const errors=[],writes=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',req=>{
   if(['POST','PUT','PATCH','DELETE'].includes(req.method())&&!req.url().endsWith('/api/login'))writes.push(req.method()+' '+new URL(req.url()).pathname)
  })
  p.setDefaultTimeout(7500)
  assert.equal((await context.request.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
  await p.goto('/admin/dashboard.html#pulpit')

  const drawer=p.locator('.case-drawer')
  async function assertGeneralCardAndClose(trigger,expectedLeadId){
   const key=await trigger.getAttribute('data-event-key')
   const beforeWrites=writes.length
   await trigger.click()
   await drawer.locator('.case-home').waitFor()
   await drawer.locator('.case-next').waitFor()
   assert.equal(await drawer.getAttribute('data-lead'),expectedLeadId)
   assert.equal(await drawer.locator('[name=day]:visible,[name=time]:visible,[name=installDay]:visible,[name=installTime]:visible,[data-reminder-when]:visible').count(),0)
   await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
   await drawer.waitFor({state:'detached'})
   assert.equal(writes.length,beforeWrites,'Samo podglądanie nie może wysyłać zapisu: '+writes.join(', '))
   if(key){
    assert.equal(await p.evaluate(()=>document.activeElement?.dataset?.eventKey||''),key,'Fokus powinien wrócić na kliknięty wpis przy '+width+' px')
   }
  }

  // 1. Pulpit — Plan dnia: Pomiar, Montaż, Przypomnienie (dziś i później) otwierają ogólną kartę bez zapisu
  const schedule=p.locator('.desk-columns article').filter({has:p.getByRole('heading',{name:'Terminy dziś',exact:true})})
  const queue=p.locator('.desk-columns article').filter({has:p.getByRole('heading',{name:'Do zrobienia',exact:true})})
  await schedule.waitFor()
  await assertGeneralCardAndClose(schedule.locator('button.desk-row').filter({hasText:'PomiarDzisQA'}),measureId)
  await assertGeneralCardAndClose(schedule.locator('button.desk-row').filter({hasText:'MontazDzisQA'}),installId)
  await assertGeneralCardAndClose(queue.locator('button.desk-row').filter({hasText:'PrzypDzisQA'}),remTodayId)
  await assertGeneralCardAndClose(queue.locator('button.desk-row').filter({hasText:'PrzypPozniejQA'}),remLaterId)

  // 2. Kalendarz — Dzień: Pomiar, Montaż, Przypomnienie + Nadchodzące otwierają ogólną kartę i zachowują datę oraz fokus
  await p.getByRole('button',{name:'Kalendarz',exact:true}).click()
  const agenda=p.locator('.cal-agenda'),upcoming=p.locator('.cal-next')
  const dateInput=p.getByLabel('Data kalendarza'),rangeSelect=p.getByLabel('Okres kalendarza')
  await agenda.locator('.cal-event').first().waitFor()
  await assertGeneralCardAndClose(agenda.locator('.cal-event').filter({hasText:'PomiarDzisQA'}),measureId)
  await assertGeneralCardAndClose(agenda.locator('.cal-event').filter({hasText:'MontazDzisQA'}),installId)
  await assertGeneralCardAndClose(agenda.locator('.cal-event').filter({hasText:'PrzypDzisQA'}),remTodayId)
  await assertGeneralCardAndClose(upcoming.locator('.cal-event').filter({hasText:'NadchodzacyQA'}),upcomingId)
  assert.equal(await dateInput.inputValue(),today)
  assert.equal(await rangeSelect.inputValue(),'Dzień')

  // 3. Kalendarz — Tydzień i Miesiąc
  await rangeSelect.selectOption('Tydzień')
  await assertGeneralCardAndClose(agenda.locator('.cal-event').filter({hasText:'Montaż drugi'}),installId)
  assert.equal(await rangeSelect.inputValue(),'Tydzień')
  assert.equal(await dateInput.inputValue(),today)
  await rangeSelect.selectOption('Miesiąc')
  await assertGeneralCardAndClose(agenda.locator('.cal-event').filter({hasText:'PrzypPozniejQA'}),remLaterId)
  assert.equal(await rangeSelect.inputValue(),'Miesiąc')
  assert.equal(await dateInput.inputValue(),today)
  await rangeSelect.selectOption('Dzień')

  // 4. Celowy "+ Termin" nadal otwiera bezpośrednio edytor wybranego typu z wybranym dniem (i bez zapisu nic nie zmienia)
  const addBtn=agenda.getByRole('button',{name:'+ Termin',exact:true})
  const planner=p.locator('#calendar-term-planner')
  await addBtn.click();await planner.waitFor()
  await planner.getByLabel('Rodzaj terminu').selectOption('1')
  await planner.getByLabel('Montaż na wybrany dzień').selectOption(installId)
  await planner.getByRole('button',{name:'Przygotuj montaż',exact:true}).click()
  await drawer.locator('[name=installDay]').waitFor()
  assert.equal(await drawer.locator('[name=installDay]').inputValue(),today)
  assert.equal(await drawer.getByRole('heading',{name:'Dodaj montaż',exact:true}).isVisible(),true)
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})
  assert.equal(writes.length,0,'Anulowane + Termin nie może niczego zapisać')

  // 5. Jawne edytowanie z karty i powrót z zachowaniem daty, filtra oraz fokusu
  await agenda.getByRole('button',{name:'Montaże',exact:true}).click()
  const targetEvent=agenda.locator('.cal-event').filter({hasText:'Montaż główny'})
  const targetKey=await targetEvent.getAttribute('data-event-key')
  await targetEvent.click()
  await drawer.locator('.case-home').waitFor()
  await drawer.locator('.case-option').filter({hasText:'Montaż'}).click()
  await drawer.locator('.case-install-list .case-option').filter({hasText:'11:30'}).click()
  await drawer.locator('[name=installNote]').fill('Montaż główny QA '+width)
  await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'})
  await drawer.getByRole('button',{name:'Zapisz montaż',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})
  await agenda.locator('.cal-event').filter({hasText:'Montaż główny QA '+width}).waitFor()
  assert.equal(await dateInput.inputValue(),today)
  assert.equal(await agenda.getByRole('button',{name:'Montaże',exact:true}).getAttribute('aria-pressed'),'true')
  assert.equal(await p.evaluate(()=>document.activeElement?.dataset?.eventKey||''),targetKey)
  // Drugi montaż nadal nienaruszony
  const [freshInstall]=await (await context.request.get('/api/admin/inquiries-v2?lead='+installId)).json()
  assert.equal(freshInstall.meeting.installs.length,2)
  assert.equal(freshInstall.meeting.installs.find(v=>v.note==='Montaż drugi')?.time,'13:00')

  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Brak poziomego przewijania przy '+width+' px')
  assert.deepEqual(errors,[])
  console.log('PASS Etap 1 Kalendarz i Pulpit -> ogólna karta + fokus + brak zapisu przy '+width+' px')

  // === ETAP 2: Przesuń, Odwołaj (pomiar i wskazany montaż), Usuń przypomnienie, statusy i wiele montaży ===
  const apiCtx=context.request
  const seedE2=async(name,status,meeting={},reminder='',notes='')=>{
   const id=randomUUID()
   assert.equal((await apiCtx.post('/api/admin/manual',{headers,data:{id,name,phone:'000000'+(++seq),source:'Telefon',message:'Etap 2 '+name}})).status(),201)
   const [lead]=await (await apiCtx.get('/api/admin/inquiries-v2?lead='+id)).json()
   const r=await apiCtx.put('/api/admin/inquiries-v2',{headers,data:{id,revision:lead.revision,status,notes,reminder,archived:false,meeting:{date:'',time:'',town:'Miejscowość QA',address:'',description:'',duration:60,installs:[],...meeting}}})
   assert.equal(r.status(),200,await r.text())
   return id
  }
  const readLead=async id=>(await (await apiCtx.get('/api/admin/inquiries-v2?lead='+id)).json())[0]
  const dayM=shift(10+width%7),dayI1=shift(12+width%7),dayI2=shift(13+width%7),dayR=shift(11+width%7)
  const quoteId=await seedE2('WycenaEtap2_'+width,'Wysłana wycena',{date:dayM,time:'10:00',address:'Pomiarowa 10',description:'Pomiar do przesunięcia i odwołania',reminderTime:'09:30'},dayR,'Notatka klienta nie do ruszenia')
  const clashPeerId=await seedE2('KolizjaPeer_'+width,'Umówiony pomiar',{})
  const closedE2Id=await seedE2('ZamknietaEtap2_'+width,'Zamknięte',{date:dayM,time:'15:00',address:'Zamknięta 1'})

  await p.reload()
  await p.getByRole('button',{name:'Kalendarz',exact:true}).click()
  await dateInput.fill(dayM)
  await agenda.locator('.cal-event').filter({hasText:'WycenaEtap2_'+width}).waitFor()

  // 2a. Przesuń pomiar ze statusu Wysłana wycena -> nie cofa etapu
  await agenda.locator('.cal-event').filter({hasText:'WycenaEtap2_'+width}).click()
  await drawer.locator('.case-home').waitFor()
  await drawer.getByRole('button',{name:'Przesuń pomiar',exact:true}).click()
  await drawer.locator('[name=time]').waitFor()
  await drawer.locator('[name=time]').fill('10:30')
  await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'})
  await drawer.getByRole('button',{name:'Zapisz pomiar',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'Wysłana wycena','Przesunięcie pomiaru nie cofa etapu')

  // 2b. Odwołaj pomiar: odrzucenie potwierdzenia nie zmienia nic, zatwierdzenie usuwa z kalendarza i kolizji + ślad w historii
  p.once('dialog',d=>d.dismiss())
  await drawer.getByRole('button',{name:'Odwołaj pomiar',exact:true}).click()
  assert.equal((await readLead(quoteId)).meeting.state,'')
  p.once('dialog',d=>d.accept())
  await drawer.getByRole('button',{name:'Odwołaj pomiar',exact:true}).click()
  await drawer.getByText('Odwołano pomiar.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'Wysłana wycena','Odwołanie pomiaru nie zmienia statusu')
  assert(await drawer.locator('.case-log').getByText('Pomiar odwołany',{exact:true}).isVisible(),'Ślad odwołania pomiaru w historii')
  // Przypomnienie i notatka nietknięte po odwołaniu pomiaru
  const afterCancelM=await readLead(quoteId)
  assert.equal(afterCancelM.reminder,dayR)
  assert.equal(afterCancelM.notes,'Notatka klienta nie do ruszenia')
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})
  assert.equal(await agenda.locator('.cal-event').filter({hasText:'WycenaEtap2_'+width}).count(),0,'Odwołany pomiar znika z aktywnego kalendarza')

  // Sprawdź brak kolizji po odwołaniu pomiaru w tym samym slocie 10:30
  await p.getByRole('button',{name:'Tablica',exact:true}).click()
  await p.locator('.command-card').filter({hasText:'KolizjaPeer_'+width}).click()
  await drawer.locator('.case-home').waitFor()
  await drawer.locator('.case-option').filter({hasText:'Pomiar'}).click()
  await drawer.locator('[name=day]').fill(dayM)
  await drawer.locator('[name=time]').fill('10:30')
  await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'})
  assert.equal(await drawer.locator('.case-warning').innerText(),'','Odwołany pomiar nie powoduje już kolizji')
  p.once('dialog',d=>d.accept())
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})

  // 2c. Usuń przypomnienie (osobna akcja) nie dotyka statusu ani notatek
  await p.locator('.command-card').filter({hasText:'WycenaEtap2_'+width}).click()
  await drawer.locator('.case-home').waitFor()
  await drawer.locator('.case-reminder').click()
  await drawer.getByRole('heading',{name:'Przypomnienie',exact:true}).waitFor()
  p.once('dialog',d=>d.accept())
  await drawer.getByRole('button',{name:'Usuń przypomnienie',exact:true}).click()
  await drawer.getByText('Usunięto przypomnienie.').waitFor()
  const afterDelRem=await readLead(quoteId)
  assert.equal(afterDelRem.reminder,'')
  assert.equal(afterDelRem.status,'Wysłana wycena')
  assert.equal(afterDelRem.notes,'Notatka klienta nie do ruszenia')

  // 2d. Zapis nowego montażu z wcześniejszego etapu (Wysłana wycena) ustawia W realizacji; bez zapisu status się nie zmienia
  await drawer.locator('.case-option').filter({hasText:'Montaż'}).click()
  await drawer.locator('[name=installDay]').fill(dayI1)
  await drawer.locator('[name=installTime]').fill('09:00')
  await drawer.locator('[name=installNote]').fill('Montaż pierwszy')
  // Wstecz bez zapisu -> status pozostaje Wysłana wycena
  p.once('dialog',d=>d.accept())
  await drawer.getByRole('button',{name:'← Wstecz',exact:true}).click()
  await drawer.locator('.case-home').waitFor()
  assert.equal((await readLead(quoteId)).status,'Wysłana wycena','Brak zapisu montażu nie zmienia statusu')

  // Teraz faktyczny zapis pierwszego montażu -> W realizacji
  await drawer.locator('.case-option').filter({hasText:'Montaż'}).click()
  await drawer.locator('[name=installDay]').fill(dayI1)
  await drawer.locator('[name=installTime]').fill('09:00')
  await drawer.locator('[name=installNote]').fill('Montaż pierwszy')
  await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'})
  await drawer.getByRole('button',{name:'Zapisz montaż',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'W realizacji','Nowy montaż z Wysłanej wyceny ustawia W realizacji')

  // 2e. Na W realizacji widoczne "Zaplanuj kolejny montaż" obok "Zakończ montaż"; dopisuje 2. i 3. montaż bez nadpisywania
  assert(await drawer.locator('.case-next').getByRole('button',{name:'Zakończ montaż',exact:true}).isVisible())
  assert(await drawer.locator('.case-next').getByRole('button',{name:'Zaplanuj kolejny montaż',exact:true}).isVisible())
  await drawer.getByRole('button',{name:'Zaplanuj kolejny montaż',exact:true}).click()
  await drawer.locator('[name=installDay]').fill(dayI2)
  await drawer.locator('[name=installTime]').fill('12:00')
  await drawer.locator('[name=installNote]').fill('Montaż drugi')
  await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'})
  await drawer.getByRole('button',{name:'Zapisz montaż',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal((await readLead(quoteId)).meeting.installs.length,2,'Drugi montaż dopisany bez nadpisania pierwszego')

  // Dopisz trzeci montaż, aby przetestować Odwołaj jednego, Przesuń drugiego i Zakończ po kolei
  await drawer.getByRole('button',{name:'Zaplanuj kolejny montaż',exact:true}).click()
  await drawer.locator('[name=installDay]').fill(dayI2)
  await drawer.locator('[name=installTime]').fill('16:30')
  await drawer.locator('[name=installNote]').fill('Montaż trzeci do odwołania')
  await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'})
  await drawer.getByRole('button',{name:'Zapisz montaż',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal((await readLead(quoteId)).meeting.installs.length,3)

  // Odwołaj wyłącznie trzeci montaż (16:30) z karty -> zostawia ślad w historii, nie rusza 1. i 2., status nadal W realizacji
  p.once('dialog',d=>d.accept())
  await drawer.getByRole('button',{name:'Odwołaj montaż '+dayI2+' 16:30',exact:true}).click()
  await drawer.getByText('Odwołano montaż.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'W realizacji')
  assert(await drawer.locator('.case-log').getByText('Montaż odwołany',{exact:true}).isVisible())
  const afterCancelInst=await readLead(quoteId)
  assert.equal(afterCancelInst.meeting.installs.filter(v=>!v.state).length,2,'Pozostałe dwa montaże aktywne')

  // Przesuń drugi montaż (12:00 -> 13:15) -> status nadal W realizacji, pierwszy nietknięty
  await drawer.getByRole('button',{name:'Przesuń montaż '+dayI2+' 12:00',exact:true}).click()
  await drawer.locator('[name=installTime]').fill('13:15')
  await drawer.getByText('Sprawdzam dostępność terminu…',{exact:true}).waitFor({state:'hidden'})
  await drawer.getByRole('button',{name:'Zapisz montaż',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'W realizacji')

  // Zakończ wybrany (pierwszy) montaż -> nadal W realizacji bo drugi aktywny
  await drawer.getByRole('button',{name:'Zakończ montaż '+dayI1+' 09:00',exact:true}).click()
  await drawer.getByRole('heading',{name:'Zakończ wybrany montaż',exact:true}).waitFor()
  await drawer.getByRole('button',{name:'Potwierdź zakończenie montażu',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'W realizacji','Po zakończeniu 1 z 2 aktywnych sprawa nadal W realizacji')

  // Zakończ ostatni aktywny montaż -> sprawa przechodzi do Zakończone
  await drawer.getByRole('button',{name:'Zakończ montaż',exact:true}).click()
  await drawer.getByRole('button',{name:'Potwierdź zakończenie',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'Zakończone','Sprawa kończy się dopiero po ostatnim aktywnym montażu')
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})

  // 2f. Sprawa Zamknięte nie wznawia się po odwołaniu pomiaru
  await p.locator('.command-tools select').selectOption('6')
  await p.locator('.command-card').filter({hasText:'ZamknietaEtap2_'+width}).click()
  await drawer.locator('.case-home').waitFor()
  p.once('dialog',d=>d.accept())
  await drawer.getByRole('button',{name:'Odwołaj pomiar',exact:true}).click()
  await drawer.getByText('Odwołano pomiar.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'Zamknięte','Sprawa zamknięta nie wznawia się po odwołaniu pomiaru')
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Brak poziomego przewijania po Etapie 2 przy '+width+' px')
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})

  assert.deepEqual(errors,[])
  console.log('PASS Etap 2 Przesuń/Odwołaj/Usuń przypomnienie + wielokrotne montaże przy '+width+' px')

  // === ETAP 3: Dostępna ikona dzwonka z datą/godziną + opcjonalny opis przypomnienia oddzielny od notatki ===
  const dayBell=shift(14+width%5)
  const bellId=await seedE2('DzwonekEtap3_'+width,'W trakcie rozmowy',{},'','Notatka prywatna klienta — bez zmian')
  const legacyBellId=await seedE2('StarszyDzwonek_'+width,'W trakcie rozmowy',{reminderTime:'08:45'},dayBell,'Notatka starszego rekordu')
  await p.reload()
  await p.getByRole('button',{name:'Tablica',exact:true}).click()
  await p.locator('.command-card').filter({hasText:'DzwonekEtap3_'+width}).click()
  await drawer.locator('.case-home').waitFor()

  // 3a. Nieustawione przypomnienie: kompaktowa ikona dzwonka (SVG, >=44px, bez szerokiego napisu "Przypomnienie")
  const bell=drawer.locator('.case-head .case-reminder')
  assert.equal(await bell.getAttribute('aria-label'),'Przypomnienie')
  assert.equal((await bell.innerText()).trim(),'','Nieustawiony dzwonek nie zajmuje miejsca tekstem')
  assert.equal(await bell.locator('svg').count(),1)
  const bellBox=await bell.boundingBox()
  assert(bellBox.width>=44&&bellBox.width<=56,'Kompaktowa szerokość ikony dzwonka: '+bellBox.width)
  assert(bellBox.height>=44,'Dostępny cel dotyku ikony dzwonka: '+bellBox.height)

  // 3b. Ustaw przypomnienie z datą, godziną i opcjonalnym opisem oddzielnym od notatki klienta
  await bell.click()
  await drawer.getByRole('heading',{name:'Przypomnienie',exact:true}).waitFor()
  const when=drawer.locator('[data-reminder-when]'),wholeDay=drawer.locator('[data-reminder-all-day]')
  const preset=label=>drawer.getByRole('button',{name:label,exact:true})
  assert.equal(await when.getAttribute('type'),'datetime-local')
  assert.equal(await when.inputValue(),'')
  assert.equal(await drawer.locator('[name=reminder]:visible,[name=reminderTime]:visible').count(),0,'Tylko jedno widoczne pole terminu')
  const beforePreset=writes.length
  await preset('+ 1 dzień').click()
  assert.equal(await when.inputValue(),shift(1)+'T09:00')
  await preset('+ Tydzień').click()
  assert.equal(await when.inputValue(),shift(8)+'T09:00')
  await when.fill('2028-01-31T10:20')
  await preset('+ Miesiąc').click()
  assert.equal(await when.inputValue(),'2028-02-29T10:20','Rok przestępny: ostatni dzień miesiąca')
  await when.fill('2027-01-31T10:20')
  await preset('+ Miesiąc').click()
  assert.equal(await when.inputValue(),'2027-02-28T10:20','Zwykły rok: ostatni dzień miesiąca')
  await when.fill('2027-03-27T10:20')
  await preset('+ 1 dzień').click()
  assert.equal(await when.inputValue(),'2027-03-28T10:20','Zmiana czasu letniego utrzymuje godzinę w Polsce')
  await wholeDay.check()
  assert.equal(await when.getAttribute('type'),'date')
  assert.equal(await when.inputValue(),'2027-03-28')
  await preset('+ Tydzień').click()
  assert.equal(await when.inputValue(),'2027-04-04')
  await wholeDay.uncheck()
  assert.equal(await when.inputValue(),'2027-04-04T10:20','Powrót do godzin zachowuje ostatnią godzinę')
  await when.fill(shift(13+width%5)+'T10:20')
  await drawer.locator('[name=reminderNote]').fill('Oddzwonić ws. próbek forniru')
  await preset('+ 1 dzień').click()
  assert.equal(await when.inputValue(),dayBell+'T10:20')
  assert.equal(await drawer.locator('[name=reminderNote]').inputValue(),'Oddzwonić ws. próbek forniru')
  assert.equal(writes.length,beforePreset,'Presety nie zapisują bez potwierdzenia')
  for(const name of ['+ 1 dzień','+ Tydzień','+ Miesiąc'])assert((await preset(name).boundingBox()).height>=44)

  await drawer.getByRole('button',{name:'Zapisz przypomnienie',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()

  assert.equal(await bell.getAttribute('data-has-reminder'),'true')
  assert(await bell.locator('.case-reminder-badge').isVisible(),'Dzwonek pokazuje datę/godzinę gdy przypomnienie ustawione')
  assert((await bell.locator('.case-reminder-badge').innerText()).includes('10:20'))
  assert((await bell.getAttribute('aria-label')).includes('Oddzwonić ws. próbek forniru'))
  assert(await drawer.locator('.case-reminder-date').getByText(/Oddzwonić ws\. próbek forniru/).isVisible())
  const bellLead=await readLead(bellId)
  assert.equal(bellLead.notes,'Notatka prywatna klienta — bez zmian','Opis przypomnienia nie zmienia prywatnej notatki klienta')
  assert.equal(bellLead.meeting.reminderNote,'Oddzwonić ws. próbek forniru')
  assert.equal(bellLead.reminder,dayBell)
  assert.equal(bellLead.meeting.reminderTime,'10:20')

  // Zmiana notatki prywatnej nie narusza opisu przypomnienia
  await drawer.getByRole('button',{name:'Notatka',exact:true}).click()
  await drawer.locator('[name=notes]').fill('Notatka prywatna klienta — dopisek')
  await drawer.getByRole('button',{name:'Zapisz notatkę',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  const bellLeadAfterNote=await readLead(bellId)
  assert.equal(bellLeadAfterNote.notes,'Notatka prywatna klienta — dopisek')
  assert.equal(bellLeadAfterNote.meeting.reminderNote,'Oddzwonić ws. próbek forniru')
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})

  // 3c. Opis przypomnienia widoczny także przy terminie w Kalendarzu i na Pulpicie (Później)
  await p.getByRole('button',{name:'Kalendarz',exact:true}).click()
  await dateInput.fill(dayBell)
  const calRemRow=agenda.locator('.cal-event').filter({hasText:'DzwonekEtap3_'+width})
  await calRemRow.waitFor()
  assert(await calRemRow.getByText('Oddzwonić ws. próbek forniru',{exact:true}).isVisible(),'Opis przypomnienia widoczny w kalendarzu')
  await p.getByRole('button',{name:'Plan dnia',exact:true}).click()
  const deskRemRow=queue.locator('button.desk-row').filter({hasText:'DzwonekEtap3_'+width})
  await deskRemRow.waitFor()
  assert(await deskRemRow.getByText('Oddzwonić ws. próbek forniru',{exact:true}).isVisible(),'Opis przypomnienia widoczny na pulpicie')

  // 3d. Starszy rekord bez reminderNote działa bez błędów i bez zapisu przy przeglądaniu
  const writesBeforeLegacy=writes.length
  const legacyRow=queue.locator('button.desk-row').filter({hasText:'StarszyDzwonek_'+width})
  await legacyRow.click()
  await drawer.locator('.case-home').waitFor()
  assert.equal(await drawer.getAttribute('data-lead'),legacyBellId)
  assert.equal(await drawer.locator('.case-head .case-reminder').getAttribute('data-has-reminder'),'true')
  assert((await drawer.locator('.case-head .case-reminder .case-reminder-badge').innerText()).includes('08:45'))
  await drawer.locator('.case-head .case-reminder').click()
  assert.equal(await drawer.locator('[name=reminderNote]').inputValue(),'')
  assert.equal(await when.inputValue(),dayBell+'T08:45')
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})
  assert.equal(writes.length,writesBeforeLegacy,'Przeglądanie starszego przypomnienia nie wykonuje zapisu')

  // 3e. Kalendarz + Termin: wybrany dzień zasila wspólne pole daty i godziny, bez zapisu.
  await p.getByRole('button',{name:'Kalendarz',exact:true}).click()
  const chosenDay=shift(20+width%5)
  await dateInput.fill(chosenDay)
  if(!await planner.isVisible())await addBtn.click()
  await planner.getByLabel('Rodzaj terminu').selectOption('2')
  await planner.getByLabel('Przypomnienie na wybrany dzień').selectOption(legacyBellId)
  p.once('dialog',d=>d.accept())
  await planner.getByRole('button',{name:'Przygotuj przypomnienie',exact:true}).click()
  await when.waitFor()
  assert.equal(await when.inputValue(),chosenDay+'T08:45')
  await preset('+ 1 dzień').click()
  assert.equal(await when.inputValue(),shift(21+width%5)+'T08:45')
  p.once('dialog',d=>d.accept())
  await drawer.getByRole('button',{name:'Zamknij ×',exact:true}).click()
  await drawer.waitFor({state:'detached'})
  assert.equal(await dateInput.inputValue(),chosenDay,'Kalendarz zachowuje datę po powrocie')
  assert.equal((await readLead(legacyBellId)).reminder,dayBell)
  assert.equal(writes.length,writesBeforeLegacy,'Anulowanie szybkiego przesunięcia nie zapisuje')

  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Brak poziomego przewijania po Etapie 3 przy '+width+' px')
  assert.deepEqual(errors,[])
  console.log('PASS Etap 3 Dzwonek + opis przypomnienia + starsze dane przy '+width+' px')
  await context.close()
 }
}finally{await browser?.close();srv.kill()}
