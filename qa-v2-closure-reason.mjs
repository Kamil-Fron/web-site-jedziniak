import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium,devices} from 'playwright'

const dir=mkdtempSync(join(tmpdir(),'viki-closure-reason-')),password=randomUUID()
const srv=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let browser
try{
 const baseURL=(await once(srv.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 const headers={Origin:baseURL}
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})

 for(const width of [390,1366]){
  const context=await browser.newContext({...(width<500?devices['iPhone 13']:{}),viewport:{width,height:844},baseURL,reducedMotion:'reduce'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
  const api=context.request
  assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
  const leadId=randomUUID()
  const leadName='PowodRezygnacjiQA_'+width
  assert.equal((await api.post('/api/admin/manual',{headers,data:{id:leadId,name:leadName,phone:'000000'+(width===390?'391':'392'),source:'Telefon',message:'Syntetyczna sprawa wyceny i powodu rezygnacji'}})).status(),201)
  const [seeded]=await (await api.get('/api/admin/inquiries-v2?lead='+leadId)).json()
  assert.equal((await api.put('/api/admin/inquiries-v2',{headers,data:{id:leadId,revision:seeded.revision,status:'Przygotowywana wycena',notes:'',reminder:'',archived:false,meeting:{date:'',time:'',town:'Dębica',address:'',description:'',duration:60,installs:[]},meta:{quote:'16000',order:'',priority:'',reason:'',contact:'',review:false}}})).status(),200)

  const readLead=async()=>(await (await api.get('/api/admin/inquiries-v2?lead='+leadId)).json())[0]
  const p=await context.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(7500)

  await p.goto('/admin/dashboard.html#zgloszenia')
  const row=p.locator(`#inbox article[data-lead="${leadId}"]`)
  await row.waitFor()
  await row.getByRole('button',{name:/Otwórz sprawę/}).click()
  const drawer=p.getByRole('dialog',{name:'Karta klienta'})
  await drawer.locator('.case-home').waitFor()

  // 1. Start w Wycena i zamówienie: "Powód zamknięcia" domyślnie ukryte i wyjęte z Tab
  await drawer.getByRole('button',{name:'Wycena i wysyłka',exact:true}).click()
  await drawer.getByRole('heading',{name:'Wycena i zamówienie',exact:true}).waitFor()
  const decision=drawer.getByLabel('Decyzja klienta')
  const reasonInput=drawer.locator('[name=reason]')
  const saveBtn=drawer.getByRole('button',{name:'Zapisz wycenę',exact:true})

  assert.equal(await reasonInput.isVisible(),false,'Powód zamknięcia ukryty domyślnie przy '+width+' px')
  assert.equal(await reasonInput.isDisabled(),true,'Powód zamknięcia wyłączony gdy ukryty')
  await decision.focus()
  await p.keyboard.press('Tab')
  assert.equal(await saveBtn.evaluate(el=>document.activeElement===el),true,'Tab pomija ukryte pole Powód zamknięcia i przechodzi na Zapisz wycenę')

  // Inna decyzja (Wysłana wycena) nadal trzyma pole ukryte i poza Tab
  await decision.selectOption('Wysłana wycena')
  assert.equal(await reasonInput.isVisible(),false)
  await decision.focus()
  await p.keyboard.press('Tab')
  assert.equal(await saveBtn.evaluate(el=>document.activeElement===el),true,'Tab pomija pole przy wyborze Wysłana wycena')

  // 2. Wybór "Rezygnacja" pokazuje pole i włącza je do Tab; zmiana na inną decyzję chowa i wyjmuje z Tab; zapis nie wysyła roboczego powodu
  await decision.selectOption('Zamknięte')
  assert.equal(await reasonInput.isVisible(),true,'Rezygnacja pokazuje Powód zamknięcia')
  assert.equal(await reasonInput.isDisabled(),false)
  await decision.focus()
  await p.keyboard.press('Tab')
  assert.equal(await reasonInput.evaluate(el=>document.activeElement===el),true,'Po wyborze Rezygnacja Tab trafia w Powód zamknięcia')
  await reasonInput.fill('Roboczy powód do zignorowania')

  // Zmiana z powrotem na "Potwierdzam wysłanie wyceny" chowa pole i wyjmuje je z Tab
  await decision.selectOption('Wysłana wycena')
  assert.equal(await reasonInput.isVisible(),false,'Zmiana decyzji z Rezygnacji chowa Powód zamknięcia')
  assert.equal(await reasonInput.isDisabled(),true)
  await decision.focus()
  await p.keyboard.press('Tab')
  assert.equal(await saveBtn.evaluate(el=>document.activeElement===el),true,'Po ukryciu Tab znów omija Powód zamknięcia')

  let sentPayload=null
  const capturePut=req=>{
   if(req.method()==='PUT'&&req.url().endsWith('/api/admin/inquiries-v2'))sentPayload=req.postDataJSON()
  }
  p.on('request',capturePut)
  await saveBtn.click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(sentPayload?.status,'Wysłana wycena')
  assert.equal(sentPayload?.meta?.reason,'','Zapis innej decyzji nie wysyła roboczego powodu')
  let dbLead=await readLead()
  assert.equal(dbLead.status,'Wysłana wycena')
  assert.equal(dbLead.meta.reason,'')

  // 3. Zapis Rezygnacji zachowuje powód w karcie i Historii; po zamknięciu zapisany powód pozostaje dostępny
  await drawer.getByRole('button',{name:'Zapisz decyzję',exact:true}).click()
  await drawer.getByRole('heading',{name:'Wycena i zamówienie',exact:true}).waitFor()
  assert.equal(await reasonInput.isVisible(),false,'Po ponownym otwarciu na aktywnym statusie pole znów ukryte')
  await decision.selectOption('Zamknięte')
  assert.equal(await reasonInput.isVisible(),true)
  await reasonInput.fill('za wysoka wycena')
  sentPayload=null
  await saveBtn.click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(sentPayload?.status,'Zamknięte')
  assert.equal(sentPayload?.meta?.reason,'za wysoka wycena')
  assert(await drawer.locator('.case-closed-reason').getByText('za wysoka wycena').isVisible(),'Zapisany powód widoczny w karcie')
  assert(await drawer.getByRole('region',{name:'Historia kontaktu'}).getByText('Powód: za wysoka wycena').isVisible(),'Zapisany powód widoczny w Historii')

  // Dostęp do już zapisanego powodu po zamknięciu (wiersz Wycena -> Wycena i zamówienie)
  await drawer.locator('.case-option').filter({hasText:'Wycena'}).click()
  await drawer.getByRole('heading',{name:'Wycena i zamówienie',exact:true}).waitFor()
  assert.equal(await reasonInput.isVisible(),true,'Po zamknięciu zapisany powód pozostaje dostępny w Wycena i zamówienie')
  assert.equal(await reasonInput.inputValue(),'za wysoka wycena')
  await drawer.getByRole('button',{name:'← Wstecz',exact:true}).click()
  await drawer.locator('.case-home').waitFor()

  // 4. Ponowne otwarcie + zapis innej decyzji po wpisaniu roboczego powodu NIE kasuje ani NIE nadpisuje uprzedniego powodu i historii
  await drawer.getByRole('button',{name:'Otwórz sprawę ponownie',exact:true}).click()
  await drawer.getByRole('button',{name:'Potwierdź ponowne otwarcie',exact:true}).click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(await drawer.locator('[name=status]').inputValue(),'Wysłana wycena')

  await drawer.getByRole('button',{name:'Zapisz decyzję',exact:true}).click()
  await drawer.getByRole('heading',{name:'Wycena i zamówienie',exact:true}).waitFor()
  assert.equal(await reasonInput.isVisible(),false,'Po wznowieniu pole Powód zamknięcia znów domyślnie ukryte')
  await decision.selectOption('Zamknięte')
  await reasonInput.fill('Nowy roboczy powód — nie zapisać')
  await decision.selectOption('W realizacji')
  assert.equal(await reasonInput.isVisible(),false)
  await drawer.locator('[name=order]').fill('15500')
  sentPayload=null
  await saveBtn.click()
  await drawer.getByText('Zapisano zmiany.').waitFor()
  assert.equal(sentPayload?.status,'W realizacji')
  assert.equal(sentPayload?.meta?.reason,'za wysoka wycena','Zapis innej decyzji zachowuje uprzedni powód i nie wysyła roboczego')
  dbLead=await readLead()
  assert.equal(dbLead.status,'W realizacji')
  assert.equal(dbLead.meta.reason,'za wysoka wycena','Uprzedni zapisany powód zachowany w bazie')
  assert.ok(dbLead.history.some(h=>h.status==='Zamknięte'&&h.closureReason==='za wysoka wycena'),'Historia z uprzednim powodem zachowana')
  assert(await drawer.getByRole('region',{name:'Historia kontaktu'}).getByText('Powód: za wysoka wycena').isVisible())

  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Brak poziomego przewijania przy '+width+' px')
  assert.deepEqual(errors,[])
  console.log('PASS Powód zamknięcia warunkowy (ukrycie/Tab/Rezygnacja/zapis/ochrona historii) przy '+width+' px')
  await context.close()
 }
}finally{await browser?.close();srv.kill()}
