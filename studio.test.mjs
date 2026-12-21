import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {googlePost,instagramPost,prepareCopy} from './publication-adapters.mjs'
import {collect,notifyInquiry,retryDelivery,listInquiries,replyMailStatus,sendInquiryReply,notificationMailStatus,saveWork} from './inquiries-v2.mjs'
import worker from './worker.mjs'
import {publicSettings,warsawDay} from './site-settings.mjs'
import {hero} from './design.mjs'
import {existsSync} from 'node:fs'
test('Migracje można powtórzyć na bazie z wcześniejszym zdjęciem i zapytaniem',()=>{
 const db=new DatabaseSync(':memory:')
 const sql=f=>db.exec(readFileSync(f+'.sql','utf8'))
 for(const f of ['001-init','005-inquiry-v2','006-workshop-and-project'])sql(f)
 db.exec("INSERT INTO photos VALUES(99,'old.jpg','inne','Stare','image/jpeg'); INSERT INTO lead_v2 VALUES('old',1,'Test','qa@example.invalid','','','Zapytanie','stored')")
 for(let i=0;i<2;i++)for(const f of ['007-projects','008-leads','009-studio','010-reviews','011-covers','012-delivery','013-platform','014-cases','015-previews'])sql(f)
 assert.equal(db.prepare('SELECT filename FROM public_photos WHERE id=99 AND project IS NULL').get().filename,'old.jpg')
 assert.equal(db.prepare('SELECT count(*) n FROM lead_v2').get().n,1)
 db.close()
})
test('Brak sekretów blokuje Worker poza trybem lokalnym',async()=>{
 for(const STAGE_MODE of ['production','test'])assert.equal((await worker.fetch(new Request('https://example.invalid/'),{STAGE_MODE})).status,503)
})
test('Jawny przełącznik TEST udostępnia stronę, ale nie panel, załączniki ani API',async()=>{
 const env={STAGE_MODE:'test',PREVIEW_PASSWORD:'synthetic',ADMIN_PASSWORD:'synthetic-local-1234',RATE_SECRET:'fake',ASSETS:{fetch:async r=>new Response(new URL(r.url).pathname)}}
 const call=(path,patch={},opts={})=>worker.fetch(new Request('https://example.invalid'+path,opts),{...env,...patch})
 assert.equal((await call('/')).status,401)
 assert.equal((await call('/',{STAGE_MODE:'unknown',VIKI_PUBLIC_PREVIEW:'true'})).status,401)
 const publicTest={VIKI_PUBLIC_PREVIEW:'true',PREVIEW_PASSWORD:undefined,DB:{prepare:()=>({first:async()=>null})},ASSETS:{fetch:async r=>new Response(readFileSync('stage-public'+new URL(r.url).pathname))}}
 const home=await call('/',publicTest)
 assert.equal(home.status,200)
 assert.match(await home.text(),/vm-hero/)
 assert.match(home.headers.get('x-robots-tag'),/noindex/)
 assert.doesNotMatch(home.headers.get('www-authenticate')||'',/Basic/)
 assert.equal((await call('/',{...publicTest,ADMIN_PASSWORD:undefined})).status,503)
 for(const path of ['/admin','/admin/dashboard.html','/admin/dashboard.js','/admin/panel-sw.js']){
  const denied=await call(path,publicTest)
  assert.equal(denied.status,303,path)
  assert.equal(denied.headers.get('location'),'/login')
 }
 assert.equal((await call('/login',publicTest)).status,200)
 for(const path of ['/api/session/keep-alive','/api/admin/hero','/api/admin/library','/api/admin/inquiries-v2','/api/admin/inquiries-v2/file/synthetic/synthetic','/api/admin/studio','/api/admin/assistant']){
  assert.equal((await call(path,publicTest)).status,401,path)
 }
})
test('Wystarczy poprawny telefon lub e-mail; oba mogą zostać zapisane',async()=>{
 const form=new FormData()
 for(const [k,v] of Object.entries({name:'Test',message:'Test formularza',phone:'+48000000000'}))form.set(k,v)
 assert.equal((await collect(form)).preference,'phone')
 assert.equal((await collect(form)).email,'')
 form.set('email','test@example.invalid')
 const both=await collect(form)
 assert.equal(both.phone,'+48000000000');assert.equal(both.email,'test@example.invalid');assert.equal(both.preference,'email')
 form.set('phone','??')
 assert.match((await collect(form)).error,/numer telefonu/)
 form.delete('phone')
 assert.equal((await collect(form)).preference,'email')
 form.delete('email')
 assert.equal((await collect(form)).error,'Podaj telefon lub adres e-mail.')
 form.set('website','x'.repeat(600));assert((await collect(form)).ignored)
})
test('Awaria e-maila i blokada niewłaściwego odbiorcy',async()=>{
 const recipient='qa@example.invalid'
 const env={STAGE_MODE:'test',VIKI_TEST_NOTIFICATION_TO:recipient,RESEND_API_KEY:'mock',VIKI_INQUIRY_FROM:'test@example.invalid',VIKI_ADMIN_URL:'https://example.invalid/admin/dashboard.html'}
 let n=0
 const mock=async()=>{n++;throw Error()}
 assert.equal(await notifyInquiry(env,'other@example.invalid','1',mock),'not_configured')
 assert.equal(await notifyInquiry(env,recipient,'1',mock),'failed')
 assert.equal(n,1)
})
test('Wygasanie według polskiej strefy czasowej',()=>{
 assert.equal(warsawDay(new Date('2026-01-31T23:10:00Z')),'2026-02-01')
 assert.equal(publicSettings({availability:'Test',untilMonth:'2020-05'}).availability,'')
})
test('Szkice Google i Instagram bez transportu, wyłącznie JPEG galerii',()=>{
 const message='Szkic'
 const g=googlePost({accountId:'123',locationId:'456',message})
 assert.equal(g.body.summary,message)
 const input={version:'v1.0',accountId:'123',publicOrigin:'https://example.invalid',filename:crypto.randomUUID()+'.jpg',message}
 const ig=instagramPost(input)
 assert.throws(()=>instagramPost({...input,filename:'/api/admin/inquiries-v2/test.jpg'}))
 assert.throws(()=>ig.publish('45','ERROR'))
 assert.equal(ig.publish('45','FINISHED').body.creation_id,'45')
 assert.match(ig.status('45').url,/status_code/)
})
test('AI wyłączone, odmowa budżetu i awaria dostawcy',async()=>{
 const args={facts:'Potwierdzony opis',tone:'Naturalny',budget:1}
 const mock={reserve:async()=>false,suggest:async()=>{throw Error()}}
 assert.equal((await prepareCopy(mock,args)).status,'disabled')
 args.enabled=true
 assert.equal((await prepareCopy(mock,args)).status,'limit')
 mock.reserve=async()=>true
 assert.equal((await prepareCopy(mock,args)).status,'unavailable')
 mock.suggest=async()=>({title:'Tytuł',unknown:'x'})
 assert.deepEqual((await prepareCopy(mock,args)).draft,{title:'Tytuł'})
})

test('Ponowienie po awarii ma ten sam klucz i nie można powtórzyć sukcesu',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['005-inquiry-v2','012-delivery'])sql.exec(readFileSync(f+'.sql','utf8'))
 const id=crypto.randomUUID(),recipient='qa@example.invalid',when=Date.now()-90000
 sql.prepare("INSERT INTO lead_v2 VALUES(?,?,'QA','','','','','failed')").run(id,when)
 sql.prepare("INSERT INTO lead_delivery VALUES(?,1,?,'failed')").run(id,when)
 const db={prepare:s=>({bind:(...args)=>({first:async()=>sql.prepare(s).get(...args),run:()=>sql.prepare(s).run(...args)})}),batch:async queries=>queries.map(q=>q.run())}
 let n=0
 const mock=async(_,options)=>{n++;assert.equal(options.headers['Idempotency-Key'],'viki-inquiry-'+id);return Response.json({})}
 const env={STAGE_MODE:'test',VIKI_TEST_NOTIFICATION_TO:recipient,RESEND_API_KEY:'mock',VIKI_INQUIRY_FROM:recipient,VIKI_ADMIN_URL:'https://example.invalid/admin/dashboard.html'}
 assert.equal((await retryDelivery(db,env,recipient,id,mock)).state,'sent')
 assert.equal((await retryDelivery(db,env,recipient,id,mock)).status,409)
 assert.equal(n,1)
 sql.close()
})

test('Start ze starszą bazą zachowuje pliki i tworzy sprawdzoną kopię przed migracją',async()=>{
 const fs=await import('node:fs')
 const {spawn}=await import('node:child_process')
 const dir=fs.mkdtempSync('.qa-backup-')
 const old=new DatabaseSync(dir+'/test.sqlite')
 old.exec(readFileSync('001-init.sql','utf8'))
 old.exec("INSERT INTO photos VALUES(71,'legacy.jpg','salon','QA','image/jpeg')")
 old.close()
 const child=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_PORT:'0',VIKI_SHOW_LOCAL_PASSWORD:'0',VIKI_LOCAL_DATA_DIR:dir}})
 try{
  const addr=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Start lokalny nie powiódł się')),6000)
   child.stdout.on('data',chunk=>{
    const url=chunk.toString().match(/READY (http:\/\/127\.0\.0\.1:\d+)/)
    if(url){clearTimeout(timer);resolve(url[1])}
   })
  })
  const [photo]=await (await fetch(addr+'/api/gallery')).json()
  assert.equal(photo.id,71)
  const copy=fs.readdirSync(dir).find(s=>s.startsWith('before-studio-'))
  const check=new DatabaseSync(dir+'/'+copy,{readOnly:true})
  assert.equal(check.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name='projects'").get().n,0)
  assert.equal(check.prepare("SELECT id FROM photos").get().id,71)
  check.close()
 }finally{child.kill()}
})

test('205 zgłoszeń, kolizja daty, stabilny kursor i sprawa poza pierwszą stroną',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['005-inquiry-v2','006-workshop-and-project','008-leads','012-delivery','014-cases'])sql.exec(readFileSync(f+'.sql','utf8'))
 const db={prepare:s=>{const run=(...xs)=>({all:async()=>({results:sql.prepare(s).all(...xs)})});return {...run(),bind:run}}}
 for(let i=0;i<205;i++)sql.prepare("INSERT INTO lead_v2 VALUES(?,10,'QA','','','','','stored')").run(crypto.randomUUID())
 const a=await listInquiries(db)
 const page=xs=>listInquiries(db,{cursor:xs.at(-1).id,before:String(xs.at(-1).created_at)})
 const b=await page(a),c=await page(b)
 assert.deepEqual([a.length,b.length,c.length],[100,100,5])
 assert.equal(new Set([...a,...b,...c].map(x=>x.id)).size,205)
 assert.deepEqual(await listInquiries(db,{lead:c[0].id}),[c[0]])
 assert.deepEqual(await listInquiries(db,{cursor:'invalid'}),[])
 sql.close()
})

import {generate,aiState} from './assistant.mjs'
test('Responses API · wyłącznik, zgoda, minimalizacja, limit, ponowienie i awaria',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','007-projects','013-platform'])sql.exec(readFileSync(f+'.sql','utf8'))
 sql.exec(`INSERT INTO photos(filename,category,alt,mime) VALUES('qa','salon','QA','image/jpeg');
 INSERT INTO projects(id,category,slug,title,published,details) VALUES('project','salon','qa','Salon',1,'{"town":"POMIŃ"}');
 INSERT INTO project_photos VALUES('qa','project',0)`)
 const env={DB:{prepare:q=>{const query=(...x)=>({first:async()=>sql.prepare(q).get(...x),all:async()=>({results:sql.prepare(q).all(...x)})});return {...query(),bind:(...x)=>({...query(...x),run:()=>sql.prepare(q).run(...x)})}}}}
 let n=0
 const mock=async(url,opt)=>{
  n++
  assert.equal(url,'https://api.openai.com/v1/responses')
  assert.equal(JSON.parse(opt.body).store,false)
  assert(!opt.body.includes('POMIŃ'))
  return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"facebook":"Salon"}'}]}],usage:{total_tokens:42}})
 }
 const b={photo:1,consent:true,operation:crypto.randomUUID(),tone:'Naturalny'}
 assert.equal((await generate(env,b,mock)).status,'disabled')
 Object.assign(env,{AI_ENABLED:'true',AI_PRIVACY_APPROVED:'true',OPENAI_API_KEY:'synthetic',AI_MODEL:'gpt-4.1-mini',AI_DAILY_REQUESTS:'3',AI_DAILY_CENTS:'2'})
 assert.equal((await generate(env,{...b,image:true},mock)).status,'invalid')
 assert.equal((await generate(env,b,mock)).draft.facebook,'Salon')
 assert.equal((await generate(env,b,mock)).status,'limit')
 b.operation=crypto.randomUUID()
 assert.equal((await generate(env,b,async()=>{throw Error()})).status,'unavailable')
 b.operation=crypto.randomUUID()
 assert.equal((await generate(env,b,mock)).status,'limit')
 assert.equal((await aiState(env)).calls,2)
 assert.equal(n,1)
 sql.close()
})

test('5000 realizacji · strony biblioteki, prywatność i mapa publiczna bez sieci',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','007-projects','013-platform'])sql.exec(readFileSync(f+'.sql','utf8'))
 const cookie='a'.repeat(64)
 sql.prepare('INSERT INTO sessions VALUES(?,?)').run(cookie,4102444800)
 sql.exec(`BEGIN;
 WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<5000)
 INSERT INTO photos(filename,category,alt,mime) SELECT i||'.jpg','salon','QA '||i,'image/jpeg' FROM n;
 INSERT INTO projects(id,category,slug,title,published) SELECT 'p'||id,'salon','projekt-'||id,alt,id!=5000 FROM photos;
 INSERT INTO project_photos SELECT filename,'p'||id,0 FROM photos;
 COMMIT;`)
 const DB={prepare:q=>{
  const query=(...args)=>({first:async()=>sql.prepare(q).get(...args),all:async()=>({results:sql.prepare(q).all(...args)})})
  return {...query(),bind:query}
 }}
 const env={DB,STAGE_MODE:'production',ADMIN_PASSWORD:crypto.randomUUID(),RATE_SECRET:crypto.randomUUID(),PUBLIC_ORIGIN:'https://example.invalid'}
 const get=path=>worker.fetch(new Request(env.PUBLIC_ORIGIN+path,{headers:{Cookie:'viki_session='+cookie}}),env)
 let next='',pages=0
 const seen=new Set()
 const start=performance.now()
 do{
  const result=await (await get('/api/admin/library?before='+next)).json()
  assert(result.items.length<=24)
  for(const x of result.items){assert(!seen.has(x.id));seen.add(x.id)}
  next=result.next
  assert(++pages<220)
 }while(next)
 console.log('SQLite 5000 · strony',pages,'ms',Math.round(performance.now()-start))
 assert.equal(seen.size,4999)
 assert(!seen.has(5000))
 const xml=await (await get('/sitemap.xml')).text()
 assert.equal(xml.match(/<loc>/g).length,5001)
 assert(xml.includes('/galeria.html</loc>'))
 assert(!xml.includes('projekt-5000'))
 assert.equal((await get('/realizacje/projekt-5000')).status,404)
 sql.prepare('UPDATE projects SET title=?,details=? WHERE id=?').run('<opis>',JSON.stringify({description:'</script><tekst>'}),'p1')
 const html=await (await get('/realizacje/projekt-1')).text()
 assert(!html.includes('</script><tekst>'))
 assert(html.includes('&lt;opis&gt;'))
 sql.close()
})
test('Odpowiedź e-mail z panelu: domyślnie wyłączony przełącznik, zgodny odbiorca, osobny Reply-To, współbieżny zapis, odcisk klucza i brak fałszywego zapisu historii',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','005-inquiry-v2','006-workshop-and-project','008-leads','012-delivery','014-cases'])sql.exec(readFileSync(f+'.sql','utf8'))
 const prep=(q,a=[])=>({bind:(...v)=>prep(q,v),first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)})
 const db={prepare:prep,batch:async xs=>{const out=[];for(const x of xs)out.push(await x.all());return out}}
 const leadId='11111111-1111-4111-8111-111111111111'
 sql.prepare("INSERT INTO lead_v2 VALUES(?,1000,'Klient','klient@example.invalid','','kuchnia','Zapytanie','not_configured')").run(leadId)
 const settings={email:'biuro@example.invalid',notificationEmail:'prywatny@example.invalid'}
 const notifActiveEnv={STAGE_MODE:'test',RESEND_API_KEY:'k',VIKI_INQUIRY_FROM:'nadawca@example.invalid',VIKI_ADMIN_URL:'https://test.example.invalid/admin/dashboard.html',VIKI_TEST_NOTIFICATION_TO:'test-box@example.invalid'}

 // 1. Notifications active do NOT enable panel replies when VIKI_PANEL_REPLY_ENABLED is unset/false
 assert.equal(notificationMailStatus(notifActiveEnv,{notificationEmail:'test-box@example.invalid'}).configured,true)
 assert.equal(replyMailStatus(notifActiveEnv,settings).ready,false)
 assert.equal(replyMailStatus({...notifActiveEnv,VIKI_PANEL_REPLY_ENABLED:'false'},settings).ready,false)
 assert.equal((await sendInquiryReply(db,notifActiveEnv,settings,{leadId,requestId:'22222222-2222-4222-8222-222222222222',subject:'Temat',message:'Treść wiadomości',expectedRecipient:'test-box@example.invalid'})).status,503)

 // 2. Dedicated Reply-To never falls back to private notificationEmail or settings.email
 const testEnv={...notifActiveEnv,VIKI_PANEL_REPLY_ENABLED:'true'}
 assert.equal(replyMailStatus(testEnv,settings).replyTo,'')
 assert.equal(replyMailStatus({...testEnv,VIKI_REPLY_TO:'odpowiedzi@example.invalid'},settings).replyTo,'odpowiedzi@example.invalid')

 // 3. TEST without VIKI_TEST_NOTIFICATION_TO is still blocked even when switch is true
 const testNoBox={STAGE_MODE:'test',VIKI_PANEL_REPLY_ENABLED:'true',RESEND_API_KEY:'k',VIKI_INQUIRY_FROM:'nadawca@example.invalid'}
 assert.equal(replyMailStatus(testNoBox,settings).ready,false)
 assert.equal((await sendInquiryReply(db,testNoBox,settings,{leadId,requestId:'22222222-2222-4222-8222-222222222222',subject:'Temat',message:'Treść wiadomości',expectedRecipient:'klient@example.invalid'})).status,503)

 // 4. Confirmed expectedRecipient is mandatory and must match actualTo
 const calls=[]
 const mockOk=async(url,opts)=>{calls.push({url,headers:opts.headers,body:JSON.parse(opts.body)});return {ok:true,status:200}}
 const reqId='33333333-3333-4333-8333-333333333333'
 assert.equal((await sendInquiryReply(db,testEnv,settings,{leadId,requestId:reqId,subject:'Bez odbiorcy',message:'Treść'},mockOk)).status,400)
 assert.equal((await sendInquiryReply(db,testEnv,settings,{leadId,requestId:reqId,subject:'Zły odbiorca',message:'Treść',expectedRecipient:'klient@example.invalid'},mockOk)).status,409)
 assert.equal(calls.length,0)

 // 5. Concurrent saveWork DURING in-flight Resend preserves BOTH note/status/quote/calls AND reply history!
 const testWithReplyTo={...testEnv,VIKI_REPLY_TO:'odpowiedzi@example.invalid'}
 const concurrentHttp=async(url,opts)=>{
  const work=await saveWork(db,{id:leadId,revision:0,status:'W trakcie rozmowy',notes:'Równoległa notatka',reminder:'',archived:false,meeting:{date:'',time:'',duration:60,town:'',address:'',description:'',state:'',buffer:0},meta:{quote:'4500',contact:'Rozmowa w locie'}})
  assert.equal(work.revision,1)
  return mockOk(url,opts)
 }
 const first=await sendInquiryReply(db,testWithReplyTo,settings,{leadId,requestId:reqId,subject:'Odpowiedź równoległa',message:'Treść odpowiedzi',expectedRecipient:'test-box@example.invalid',to:'obcy@example.invalid'},concurrentHttp)
 assert.equal(first.ok,true);assert.equal(first.duplicate,false);assert.equal(first.historySaved,true)
 assert.equal(calls.length,1)
 assert.deepEqual(calls[0].body.to,['test-box@example.invalid'])
 assert.equal(calls[0].body.reply_to,'odpowiedzi@example.invalid')
 assert.equal(calls[0].body.attachments,undefined)
 assert.equal(calls[0].headers['Idempotency-Key'],'viki-reply-'+leadId+'-'+reqId)
 let [listed]=await listInquiries(db,{lead:leadId})
 assert.equal(listed.status,'W trakcie rozmowy')
 assert.equal(listed.notes,'Równoległa notatka')
 assert.equal(listed.meta.quote,'4500')
 assert.equal(listed.meta.calls.length,1)
 assert.equal(listed.meta.replies.filter(r=>r.state==='sent').length,1)

 // 6. Concurrent saveWork using json_patch AFTER reply also preserves replies without overwriting
 const saveAfter=await saveWork(db,{id:leadId,revision:1,status:'Umówiony pomiar',notes:'Notatka po wysyłce',reminder:'',archived:false,meeting:{date:'2027-08-10',time:'10:00',duration:60,town:'Dębica',address:'',description:'',state:'',buffer:0},meta:{quote:'4800',contact:'Druga rozmowa'}})
 assert.equal(saveAfter.revision,2)
 ;[listed]=await listInquiries(db,{lead:leadId})
 assert.equal(listed.status,'Umówiony pomiar')
 assert.equal(listed.meta.quote,'4800')
 assert.equal(listed.meta.calls.length,2)
 assert.equal(listed.meta.replies.filter(r=>r.state==='sent').length,1)

 // 7. Duplicate requestId with identical payload does NOT call Resend; altered content with same requestId -> 409!
 const dup=await sendInquiryReply(db,testWithReplyTo,settings,{leadId,requestId:reqId,subject:'Odpowiedź równoległa',message:'Treść odpowiedzi',expectedRecipient:'test-box@example.invalid'},mockOk)
 assert.equal(dup.ok,true);assert.equal(dup.duplicate,true);assert.equal(calls.length,1)
 const tampered=await sendInquiryReply(db,testWithReplyTo,settings,{leadId,requestId:reqId,subject:'Zmieniony temat',message:'Treść odpowiedzi',expectedRecipient:'test-box@example.invalid'},mockOk)
 assert.equal(tampered.status,409);assert.equal(calls.length,1)

 // 8. Uncertain network error vs definite 4xx refusal + fingerprint guard on retry
 const retryId='44444444-4444-4444-8444-444444444444'
 const unc=await sendInquiryReply(db,testWithReplyTo,settings,{leadId,requestId:retryId,subject:'Niepewny',message:'Stała treść',expectedRecipient:'test-box@example.invalid'},async()=>{throw Error('net')})
 assert.equal(unc.status,502);assert.equal(unc.outcome,'uncertain');assert.equal(unc.historySaved,true)
 // Changed message with same requestId MUST be rejected with 409
 assert.equal((await sendInquiryReply(db,testWithReplyTo,settings,{leadId,requestId:retryId,subject:'Niepewny',message:'Inna treść!',expectedRecipient:'test-box@example.invalid'},mockOk)).status,409)
 // Exact same payload retries with the SAME Idempotency-Key
 const rec=await sendInquiryReply(db,testWithReplyTo,settings,{leadId,requestId:retryId,subject:'Niepewny',message:'Stała treść',expectedRecipient:'test-box@example.invalid'},mockOk)
 assert.equal(rec.ok,true);assert.equal(calls.at(-1).headers['Idempotency-Key'],'viki-reply-'+leadId+'-'+retryId)
 // Definite 4xx refusal returns outcome='rejected' (422) and blocks reusing the rejected key
 const refId='66666666-6666-4666-8666-666666666666'
 const ref=await sendInquiryReply(db,testWithReplyTo,settings,{leadId,requestId:refId,subject:'Odmowa',message:'Treść',expectedRecipient:'test-box@example.invalid'},async()=>({ok:false,status:422}))
 assert.equal(ref.status,422);assert.equal(ref.outcome,'rejected')
 assert.equal((await sendInquiryReply(db,testWithReplyTo,settings,{leadId,requestId:refId,subject:'Odmowa',message:'Treść',expectedRecipient:'test-box@example.invalid'},mockOk)).status,409)

 // 9. Production uses saved card email and requires confirmedRecipient === cardEmail
 const prodEnv={STAGE_MODE:'production',VIKI_PANEL_REPLY_ENABLED:'true',RESEND_API_KEY:'k',VIKI_INQUIRY_FROM:'nadawca@example.invalid',VIKI_REPLY_TO:'reply@example.invalid'}
 assert.equal((await sendInquiryReply(db,prodEnv,settings,{leadId,requestId:'55555555-5555-4555-8555-555555555555',subject:'Produkcja',message:'Treść prod',expectedRecipient:'inny@example.invalid'},mockOk)).status,409)
 const prodOut=await sendInquiryReply(db,prodEnv,settings,{leadId,requestId:'55555555-5555-4555-8555-555555555555',subject:'Produkcja',message:'Treść prod',expectedRecipient:'klient@example.invalid',to:'haker@example.invalid'},mockOk)
 assert.equal(prodOut.ok,true);assert.equal(prodOut.historySaved,true)
 assert.deepEqual(calls.at(-1).body.to,['klient@example.invalid'])
 assert.equal(calls.at(-1).body.reply_to,'reply@example.invalid')

 // 10. Unconfirmed history write is reported honestly (historySaved: false + warning)
 const brokenSaveDb={
  prepare:(q,a=[])=>({
   bind:(...v)=>brokenSaveDb.prepare(q,v),
   first:async()=>{if(q.includes("UPDATE case_info SET meta=json_set")&&a[0]?.includes('"77777777-7777-4777-8777-777777777777"')&&!a[0]?.includes('"pending"'))throw Error('db down');return sql.prepare(q).get(...a)},
   all:async()=>({results:sql.prepare(q).all(...a)}),
   run:async()=>sql.prepare(q).run(...a)
  })
 }
 const noHist=await sendInquiryReply(brokenSaveDb,prodEnv,settings,{leadId,requestId:'77777777-7777-4777-8777-777777777777',subject:'Brak zapisu historii',message:'Treść testowa',expectedRecipient:'klient@example.invalid'},mockOk)
 assert.equal(noHist.ok,true);assert.equal(noHist.historySaved,false);assert.match(noHist.warning,/nie udało się potwierdzić zapisu w historii/i)
 sql.close()
})
test('Ponowienie odpowiedzi e-mail: 409 w toku nie jest odmową, utrwalony firstAt, blokada po oknie i brak nadpisania sent przez równoległą próbę',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','005-inquiry-v2','006-workshop-and-project','008-leads','012-delivery','014-cases'])sql.exec(readFileSync(f+'.sql','utf8'))
 const prep=(q,a=[])=>({bind:(...v)=>prep(q,v),first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)})
 const db={prepare:prep,batch:async xs=>{const out=[];for(const x of xs)out.push(await x.all());return out}}
 const leadId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
 sql.prepare("INSERT INTO lead_v2 VALUES(?,1000,'Klient Ponowienie','klient@example.invalid','','kuchnia','Zapytanie','not_configured')").run(leadId)
 const settings={email:'biuro@example.invalid'}
 const env={STAGE_MODE:'test',VIKI_PANEL_REPLY_ENABLED:'true',RESEND_API_KEY:'k',VIKI_INQUIRY_FROM:'nadawca@example.invalid',VIKI_TEST_NOTIFICATION_TO:'test-box@example.invalid',VIKI_REPLY_TO:'reply@example.invalid'}
 const T0=1_700_000_000_000

 // 1. In-flight 409 is outcome='uncertain' (NOT rejected) and returns original requestId for both same-key and new-key retries
 const inFlightKey='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
 let releaseFirst
 const firstGate=new Promise(r=>{releaseFirst=r})
 let resendHits=0
 const slowOk=async()=>{resendHits++;await firstGate;return {ok:true,status:200}}
 const p1=sendInquiryReply(db,env,settings,{leadId,requestId:inFlightKey,subject:'Próba w toku',message:'Stała treść wiadomości',expectedRecipient:'test-box@example.invalid'},slowOk,T0)
 await new Promise(r=>setTimeout(r,15))
 const fastSame=await sendInquiryReply(db,env,settings,{leadId,requestId:inFlightKey,subject:'Próba w toku',message:'Stała treść wiadomości',expectedRecipient:'test-box@example.invalid'},slowOk,T0+2000)
 assert.equal(fastSame.status,409);assert.equal(fastSame.outcome,'uncertain');assert.equal(fastSame.inProgress,true);assert.equal(fastSame.requestId,inFlightKey)
 const fastNewKey=await sendInquiryReply(db,env,settings,{leadId,requestId:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',subject:'Próba w toku',message:'Stała treść wiadomości',expectedRecipient:'test-box@example.invalid'},slowOk,T0+3000)
 assert.equal(fastNewKey.status,409);assert.equal(fastNewKey.outcome,'uncertain');assert.equal(fastNewKey.inProgress,true);assert.equal(fastNewKey.requestId,inFlightKey)
 assert.equal(resendHits,1)
 releaseFirst()
 const r1=await p1
 assert.equal(r1.ok,true);assert.equal(r1.outcome,'sent');assert.equal(resendHits,1)
 // Reopening with new requestId after confirmed acceptance still prevents a second email
 const afterRefresh=await sendInquiryReply(db,env,settings,{leadId,requestId:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',subject:'Próba w toku',message:'Stała treść wiadomości',expectedRecipient:'test-box@example.invalid'},slowOk,T0+5000)
 assert.equal(afterRefresh.ok,true);assert.equal(afterRefresh.duplicate,true);assert.equal(resendHits,1)

 // 2. Slower parallel attempt MUST NOT overwrite confirmed 'sent' acceptance (both directions)
 const raceKey='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
 let releaseSlowFail
 const slowFailGate=new Promise(r=>{releaseSlowFail=r})
 const slowFail=sendInquiryReply(db,env,settings,{leadId,requestId:raceKey,subject:'Wyścig',message:'Treść wyścigu',expectedRecipient:'test-box@example.invalid'},async()=>{await slowFailGate;throw Error('late timeout')},T0)
 await new Promise(r=>setTimeout(r,15))
 // Retry after stale in-flight threshold (>15s) succeeds and writes state='sent'
 const winner=await sendInquiryReply(db,env,settings,{leadId,requestId:raceKey,subject:'Wyścig',message:'Treść wyścigu',expectedRecipient:'test-box@example.invalid'},async()=>({ok:true,status:200}),T0+20000)
 assert.equal(winner.ok,true);assert.equal(winner.outcome,'sent')
 // Slow attempt finishes late with network error -> DB MUST remain 'sent' and firstAt unchanged!
 releaseSlowFail()
 const lateRes=await slowFail
 assert.equal(lateRes.ok,true);assert.equal(lateRes.duplicate,true);assert.equal(lateRes.outcome,'sent')
 let [listed]=await listInquiries(db,{lead:leadId})
 const raceRec=listed.meta.replies.find(r=>r.id===raceKey)
 assert.equal(raceRec.state,'sent');assert.equal(raceRec.firstAt,T0)

 // Reverse race: Attempt 1 gets 200 OK while Attempt 2 finishes later with 500 -> DB MUST remain 'sent'
 const raceKey2='f1111111-1111-4111-8111-111111111111'
 let releaseA1,releaseA2
 const g1=new Promise(r=>{releaseA1=r}),g2=new Promise(r=>{releaseA2=r})
 const a1=sendInquiryReply(db,env,settings,{leadId,requestId:raceKey2,subject:'Wyścig 2',message:'Treść wyścigu 2',expectedRecipient:'test-box@example.invalid'},async()=>{await g1;return {ok:true,status:200}},T0)
 await new Promise(r=>setTimeout(r,15))
 const a2=sendInquiryReply(db,env,settings,{leadId,requestId:raceKey2,subject:'Wyścig 2',message:'Treść wyścigu 2',expectedRecipient:'test-box@example.invalid'},async()=>{await g2;return {ok:false,status:500}},T0+20000)
 await new Promise(r=>setTimeout(r,15))
 releaseA1();await a1
 releaseA2();const a2Res=await a2
 assert.equal(a2Res.ok,true);assert.equal(a2Res.outcome,'sent')
 ;[listed]=await listInquiries(db,{lead:leadId})
 assert.equal(listed.meta.replies.find(r=>r.id===raceKey2).state,'sent')

 // 3. firstAt is immutable across retries and safe 23h window blocks replay (same key AND fresh key)
 const expKey='f2222222-2222-4222-8222-222222222222'
 let expHits=0
 const fail500=async()=>{expHits++;return {ok:false,status:500}}
 const u1=await sendInquiryReply(db,env,settings,{leadId,requestId:expKey,subject:'Okno klucza',message:'Treść okna czasowego',expectedRecipient:'test-box@example.invalid'},fail500,T0)
 assert.equal(u1.status,502);assert.equal(u1.outcome,'uncertain');assert.equal(u1.firstAt,T0);assert.equal(u1.expiresAt,T0+23*3600000)
 // Retry at T0 + 20h is allowed, keeps original key, and DOES NOT extend firstAt!
 const u2=await sendInquiryReply(db,env,settings,{leadId,requestId:expKey,subject:'Okno klucza',message:'Treść okna czasowego',expectedRecipient:'test-box@example.invalid'},fail500,T0+20*3600000)
 assert.equal(u2.status,502);assert.equal(u2.outcome,'uncertain');assert.equal(u2.firstAt,T0);assert.equal(u2.expiresAt,T0+23*3600000)
 assert.equal(expHits,2)
 // Different requestId for identical content within window returns uncertain + original key without calling Resend
 const diffKey=await sendInquiryReply(db,env,settings,{leadId,requestId:'f3333333-3333-4333-8333-333333333333',subject:'Okno klucza',message:'Treść okna czasowego',expectedRecipient:'test-box@example.invalid'},fail500,T0+21*3600000)
 assert.equal(diffKey.status,409);assert.equal(diffKey.outcome,'uncertain');assert.equal(diffKey.retryWithOriginalKey,true);assert.equal(diffKey.requestId,expKey);assert.equal(expHits,2)
 // Past 23h from firstAt (only 3h1m after u2!) -> strictly BLOCKED for BOTH original key and brand-new key
 const blkSame=await sendInquiryReply(db,env,settings,{leadId,requestId:expKey,subject:'Okno klucza',message:'Treść okna czasowego',expectedRecipient:'test-box@example.invalid'},fail500,T0+23*3600000+60000)
 assert.equal(blkSame.status,409);assert.equal(blkSame.outcome,'blocked');assert.equal(blkSame.expired,true);assert.equal(expHits,2)
 const blkNew=await sendInquiryReply(db,env,settings,{leadId,requestId:'f4444444-4444-4444-8444-444444444444',subject:'Okno klucza',message:'Treść okna czasowego',expectedRecipient:'test-box@example.invalid'},fail500,T0+23*3600000+60000)
 assert.equal(blkNew.status,409);assert.equal(blkNew.outcome,'blocked');assert.equal(blkNew.expired,true);assert.equal(expHits,2)
 // Changed message content after expiry is a distinct message and succeeds
 const distinct=await sendInquiryReply(db,env,settings,{leadId,requestId:'f5555555-5555-4555-8555-555555555555',subject:'Okno klucza · nowa',message:'Zmieniona treść po sprawdzeniu panelu dostawcy.',expectedRecipient:'test-box@example.invalid'},async()=>({ok:true,status:200}),T0+23*3600000+60000)
 assert.equal(distinct.ok,true);assert.equal(distinct.outcome,'sent')
 sql.close()
})
test('Porządki odbiorowe: wycofane /api/contact z zachowaniem historii inbox, status poczty bez sekretów, oznaczenia inspiracji i brak starej nazwy Workera',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','002-site-settings','004-facebook-publish','005-inquiry-v2','006-workshop-and-project','007-projects','008-leads','009-studio','010-reviews','011-covers','012-delivery','013-platform','014-cases','015-previews'])sql.exec(readFileSync(f+'.sql','utf8'))
 const sess='a'.repeat(64)
 sql.prepare('INSERT INTO sessions VALUES(?,?)').run(sess,Math.floor(Date.now()/1000)+3600)
 sql.prepare("INSERT INTO inbox(name,email,message) VALUES('Historyczny','old@example.invalid','Dawne zgłoszenie zachowane w bazie')").run()
 const prep=(q,a=[])=>({bind:(...v)=>prep(q,v),first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)})
 const env={STAGE_MODE:'test',VIKI_PUBLIC_PREVIEW:'true',ADMIN_PASSWORD:'secret-admin-pass-1234',RATE_SECRET:'rate-secret-1234',RESEND_API_KEY:'re_secret_never_expose',VIKI_INQUIRY_FROM:'from@example.invalid',VIKI_TEST_NOTIFICATION_TO:'test@example.invalid',DB:{prepare:prep},ASSETS:{fetch:async()=>new Response('',{status:404})}}
 const gone=await worker.fetch(new Request('https://example.invalid/api/contact',{method:'POST',headers:{Origin:'https://example.invalid','Content-Type':'application/json'},body:JSON.stringify({name:'Test',email:'t@example.invalid',message:'Wiadomość testowa'})}),env)
 assert.equal(gone.status,410)
 const hist=await worker.fetch(new Request('https://example.invalid/api/admin/inbox',{headers:{Cookie:'viki_session='+sess}}),env)
 assert.equal(hist.status,200)
 assert.equal((await hist.json())[0].name,'Historyczny')
 const studio=await worker.fetch(new Request('https://example.invalid/api/admin/studio',{headers:{Cookie:'viki_session='+sess}}),env)
 assert.equal(studio.status,200)
 const bodyText=await studio.text()
 assert.equal(bodyText.includes('re_secret_never_expose'),false)
 const studioJson=JSON.parse(bodyText)
 assert.equal(studioJson.mail.replies.ready,false)
 assert.equal(studioJson.mail.replies.enabled,false)
 assert.equal(studioJson.mail.notifications.configured,false)
 // HERO badge matches active slide: real work slide has no "Inspiracje AI", inspiration slide has "Inspiracja"
 const workHero=hero(3,{start:0,seconds:8,auto:false,slides:[{id:1,src:'/images/a.jpg',alt:'Kuchnia dębowa',slug:'kuchnia-debowa',crop:[50,50,100,50,50,100]},{demo:2,crop:[70,50,100,42,50,100]}],coverSlug:'kuchnia-debowa'},true)
 assert.match(workHero,/<i class="vm-badge"[^>]*><\/i>/)
 const inspHero=hero(3,{start:0,seconds:8,auto:false,slides:[{id:2,src:'/images/b.jpg',alt:'Zdjęcie przykładowe: Kuchnia',crop:[50,50,100,50,50,100]}]},true)
 assert.match(inspHero,/<i class="vm-badge"[^>]*>Inspiracja<\/i>/)
 // Outdated worker name removed from dashboard help & privacy template kept outside stage-public
 assert.equal(readFileSync('stage-public/admin/dashboard.html','utf8').includes('vikimeble-podglad'),false)
 assert.equal(existsSync('PRIVACY_TEMPLATE.md'),true)
 assert.equal(existsSync('stage-public/polityka-prywatnosci.html'),false)
 assert.match(readFileSync('PRIVACY_TEMPLATE.md','utf8'),/\[UZUPEŁNIJ:/)
 sql.close()
})
test('Sprawa Zamknięte zapisuje powód rezygnacji w historii bez archiwizacji i nie wznawia się przypadkiem',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','005-inquiry-v2','006-workshop-and-project','008-leads','012-delivery','014-cases'])sql.exec(readFileSync(f+'.sql','utf8'))
 const prep=(q,a=[])=>({bind:(...v)=>prep(q,v),first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)})
 const db={prepare:prep,batch:async xs=>{const out=[];for(const x of xs)out.push(await x.all());return out}}
 const id='99999999-9999-4999-8999-999999999999'
 sql.prepare("INSERT INTO lead_v2 VALUES(?,1000,'Klient Zamknięty','k@example.invalid','Dębica','kuchnia','Zapytanie testowe','not_configured')").run(id)
 const emptyMeeting={date:'',time:'',duration:60,town:'Dębica',address:'',description:'',state:'',buffer:0,installs:[]}
 const s1=await saveWork(db,{id,revision:0,status:'Wysłana wycena',notes:'',reminder:'2027-08-01',archived:false,meeting:emptyMeeting,meta:{quote:'19000',order:'',priority:'',reason:'',contact:'',review:false}})
 assert.equal(s1.revision,1)
 const s2=await saveWork(db,{id,revision:1,status:'Zamknięte',notes:'',reminder:'2027-08-01',archived:false,meeting:emptyMeeting,meta:{quote:'19000',order:'',priority:'',reason:'za wysoka wycena',contact:'',review:false}})
 assert.equal(s2.revision,2)
 let [lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'Zamknięte')
 assert.equal(lead.archived,0)
 assert.equal(lead.meta.reason,'za wysoka wycena')
 assert.equal(lead.history.at(-1).status,'Zamknięte')
 assert.equal(lead.history.at(-1).closureReason,'za wysoka wycena')
 // Editing note or scheduling install on Zamknięte MUST NOT auto-reopen
 const s3=await saveWork(db,{id,revision:2,status:'Zamknięte',notes:'Notatka po zamknięciu',reminder:'2027-08-01',archived:false,meeting:{...emptyMeeting,installChange:'11111111-1111-4111-8111-111111111111',installs:[{id:'11111111-1111-4111-8111-111111111111',date:'2027-09-01',time:'10:00',minutes:120,address:'',note:'',state:''}]},meta:{quote:'19000',order:'',priority:'',reason:'za wysoka wycena',contact:'',review:false}})
 assert.equal(s3.revision,3)
 ;[lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'Zamknięte')
 assert.equal(lead.archived,0)
 // Explicit reopen returns to active stage while preserving prior closureReason in history
 const s4=await saveWork(db,{id,revision:3,status:'Wysłana wycena',notes:'Notatka po zamknięciu',reminder:'2027-08-01',archived:false,meeting:emptyMeeting,meta:{quote:'19000',order:'',priority:'',reason:'za wysoka wycena',contact:'',review:false}})
 assert.equal(s4.revision,4)
 ;[lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'Wysłana wycena')
 assert.equal(lead.meta.reason,'za wysoka wycena')
 assert.ok(lead.history.some(h=>h.status==='Zamknięte'&&h.closureReason==='za wysoka wycena'))
 sql.close()
})
test('Walidacja /api/upload odrzuca fałszywy plik, niezgodny MIME i nieskonwertowany AVIF',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','002-site-settings','004-facebook-publish','005-inquiry-v2','006-workshop-and-project','007-projects','008-leads','009-studio','010-reviews','011-covers','012-delivery','013-platform','014-cases','015-previews'])sql.exec(readFileSync(f+'.sql','utf8'))
 const sess='b'.repeat(64)
 sql.prepare('INSERT INTO sessions VALUES(?,?)').run(sess,Math.floor(Date.now()/1000)+3600)
 const prep=(q,a=[])=>({bind:(...v)=>prep(q,v),first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)})
 const env={STAGE_MODE:'test',VIKI_PUBLIC_PREVIEW:'true',ADMIN_PASSWORD:'secret-admin-pass-1234',RATE_SECRET:'rate-secret-1234',DB:{prepare:prep,batch:async xs=>{const out=[];for(const x of xs)out.push(await x.all());return out}},ASSETS:{fetch:async()=>new Response('',{status:404})}}
 const sendUpload=async(file)=>{
  const fd=new FormData()
  fd.set('category','kuchnia');fd.set('destination','new');fd.set('title','Test walidacji');fd.set('operation',crypto.randomUUID())
  fd.append('images',file)
  const req=new Request('https://example.invalid/api/upload',{method:'POST',headers:{Origin:'https://example.invalid',Cookie:'viki_session='+sess,'Content-Length':'2000'},body:fd})
  return worker.fetch(req,env)
 }
 // 1. Fake .avif with text bytes -> 400
 const fake=await sendUpload(new File([new TextEncoder().encode('not-an-avif-payload-1234567890')],'fake.avif',{type:'image/avif'}))
 assert.equal(fake.status,400)
 // 2. Real PNG bytes with spoofed image/jpeg MIME -> 400
 const pngHeader=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,2,0,0,0,144,119,83,222])
 const mismatch=await sendUpload(new File([pngHeader],'spoof.jpg',{type:'image/jpeg'}))
 assert.equal(mismatch.status,400)
 assert.match((await mismatch.json()).error,/Typ pliku nie zgadza się/i)
 // 3. Unconverted raw AVIF header directly to /api/upload -> clear 400 instructing panel conversion
 const rawAvif=new Uint8Array([0,0,0,28,102,116,121,112,97,118,105,102,0,0,0,0,109,105,102,49,97,118,105,102,109,105,97,102])
 const directAvif=await sendUpload(new File([rawAvif],'direct.avif',{type:'image/avif'}))
 assert.equal(directAvif.status,400)
 assert.match((await directAvif.json()).error,/AVIF.*panel/i)
 sql.close()
})
test('Etap 2: odwołanie pomiaru/montażu zostawia ślad bez psucia statystyk, montaż z wcześniejszego etapu ustawia W realizacji, brak regresji i auto-wznowienia',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','002-site-settings','004-facebook-publish','005-inquiry-v2','006-workshop-and-project','007-projects','008-leads','009-studio','010-reviews','011-covers','012-delivery','013-platform','014-cases','015-previews'])sql.exec(readFileSync(f+'.sql','utf8'))
 const sess='c'.repeat(64)
 sql.prepare('INSERT INTO sessions VALUES(?,?)').run(sess,Math.floor(Date.now()/1000)+3600)
 const prep=(q,a=[])=>({bind:(...v)=>prep(q,v),first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)})
 const db={prepare:prep,batch:async xs=>{const out=[];for(const x of xs)out.push(await x.all());return out}}
 const id='88888888-8888-4888-8888-888888888888'
 const v1='11111111-1111-4111-8111-111111111111',v2='22222222-2222-4222-8222-222222222222'
 sql.prepare("INSERT INTO lead_v2 VALUES(?,?,'Klient Etap2','e2@example.invalid','Dębica','kuchnia','Zapytanie etap 2','manual')").run(id,Date.now())
 const baseMeta={quote:'12000',order:'',priority:'',reason:'',contact:'',review:false}
 const s1=await saveWork(db,{id,revision:0,status:'Wysłana wycena',notes:'Notatka bazowa',reminder:'2027-08-10',archived:false,meeting:{date:'2027-08-05',time:'10:00',duration:60,town:'Dębica',address:'Polna 1',description:'Pomiar testowy',state:'',buffer:0,installs:[]},meta:baseMeta})
 assert.equal(s1.revision,1)
 // 1. Przesunięcie pomiaru na etapie Wysłana wycena nie cofa etapu
 const s2=await saveWork(db,{id,revision:1,status:'Wysłana wycena',notes:'Notatka bazowa',reminder:'2027-08-10',archived:false,meeting:{date:'2027-08-06',time:'11:00',duration:60,town:'Dębica',address:'Polna 1',description:'Pomiar testowy',state:'',buffer:0,installs:[]},meta:baseMeta})
 assert.equal(s2.revision,2)
 let [lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'Wysłana wycena')
 // 2. Odwołanie pomiaru zostawia ślad w historii, nie zmienia etapu ani przypomnienia
 const s3=await saveWork(db,{id,revision:2,status:'Wysłana wycena',notes:'Notatka bazowa',reminder:'2027-08-10',archived:false,meeting:{date:'2027-08-06',time:'11:00',duration:60,town:'Dębica',address:'Polna 1',description:'Pomiar testowy',state:'Odwołany',buffer:0,installs:[]},meta:baseMeta})
 assert.equal(s3.revision,3)
 ;[lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'Wysłana wycena')
 assert.equal(lead.reminder,'2027-08-10')
 assert.ok(lead.history.some(h=>h.event==='Pomiar odwołany'&&h.detail.includes('2027-08-06')))
 // 3. Nowy montaż z wcześniejszego etapu ustawia W realizacji
 const inst1={id:v1,date:'2027-08-15',time:'09:00',minutes:180,address:'Polna 1',note:'Etap 1',state:''}
 const s4=await saveWork(db,{id,revision:3,status:'Wysłana wycena',notes:'Notatka bazowa',reminder:'2027-08-10',archived:false,meeting:{date:'2027-08-06',time:'11:00',duration:60,town:'Dębica',address:'Polna 1',description:'Pomiar testowy',state:'Odwołany',buffer:0,installChange:v1,installs:[inst1]},meta:baseMeta})
 assert.equal(s4.revision,4)
 ;[lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'W realizacji')
 // 4. Dopisanie drugiego montażu i odwołanie wyłącznie pierwszego (drugi nietknięty, status nadal W realizacji)
 const inst2={id:v2,date:'2027-08-16',time:'12:00',minutes:120,address:'Polna 1',note:'Etap 2',state:''}
 const s5=await saveWork(db,{id,revision:4,status:'W realizacji',notes:'Notatka bazowa',reminder:'2027-08-10',archived:false,meeting:{date:'2027-08-06',time:'11:00',duration:60,town:'Dębica',address:'Polna 1',description:'Pomiar testowy',state:'Odwołany',buffer:0,installChange:v2,installs:[inst1,inst2]},meta:baseMeta})
 assert.equal(s5.revision,5)
 const s6=await saveWork(db,{id,revision:5,status:'W realizacji',notes:'Notatka bazowa',reminder:'2027-08-10',archived:false,meeting:{date:'2027-08-06',time:'11:00',duration:60,town:'Dębica',address:'Polna 1',description:'Pomiar testowy',state:'Odwołany',buffer:0,installChange:v1,installs:[{...inst1,state:'Odwołany'},inst2]},meta:baseMeta})
 assert.equal(s6.revision,6)
 ;[lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'W realizacji')
 assert.equal(lead.meeting.installs.find(x=>x.id===v1).state,'Odwołany')
 assert.equal(lead.meeting.installs.find(x=>x.id===v2).state,'')
 assert.ok(lead.history.some(h=>h.event==='Montaż odwołany'&&h.detail.includes('Etap 1')))
 // 5. Raport /api/admin/studio nie ma klucza "undefined" w transitions po wpisach odwołania
 const env={STAGE_MODE:'test',VIKI_PUBLIC_PREVIEW:'true',ADMIN_PASSWORD:'secret-admin-pass-1234',RATE_SECRET:'rate-secret-1234',DB:db,ASSETS:{fetch:async()=>new Response('',{status:404})}}
 const studioRes=await worker.fetch(new Request('https://example.invalid/api/admin/studio',{headers:{Cookie:'viki_session='+sess}}),env)
 assert.equal(studioRes.status,200)
 const studioJson=await studioRes.json()
 assert.equal('undefined' in studioJson.transitions,false)
 // 6. Zakończone nie wznawia się przy dopisaniu lub edycji montażu
 const s7=await saveWork(db,{id,revision:6,status:'Zakończone',notes:'Notatka bazowa',reminder:'',archived:false,meeting:{date:'2027-08-06',time:'11:00',duration:60,town:'Dębica',address:'Polna 1',description:'Pomiar testowy',state:'Odwołany',buffer:0,installChange:v2,installs:[{...inst1,state:'Odwołany'},{...inst2,state:'Wykonany'}]},meta:baseMeta})
 assert.equal(s7.revision,7)
 const v3='33333333-3333-4333-8333-333333333333'
 const s8=await saveWork(db,{id,revision:7,status:'Zakończone',notes:'Notatka bazowa',reminder:'',archived:false,meeting:{date:'2027-08-06',time:'11:00',duration:60,town:'Dębica',address:'Polna 1',description:'Pomiar testowy',state:'Odwołany',buffer:0,installChange:v3,installs:[{...inst1,state:'Odwołany'},{...inst2,state:'Wykonany'},{id:v3,date:'2027-08-20',time:'10:00',minutes:60,address:'Polna 1',note:'Poprawka',state:''}]},meta:baseMeta})
 assert.equal(s8.revision,8)
 ;[lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'Zakończone')
 sql.close()
})
test('Etap 3: opcjonalny opis przypomnienia (reminderNote) w JSON bez migracji, oddzielny od notatek i zgodny ze starszymi rekordami',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','002-site-settings','004-facebook-publish','005-inquiry-v2','006-workshop-and-project','007-projects','008-leads','009-studio','010-reviews','011-covers','012-delivery','013-platform','014-cases','015-previews'])sql.exec(readFileSync(f+'.sql','utf8'))
 const sess='d'.repeat(64)
 sql.prepare('INSERT INTO sessions VALUES(?,?)').run(sess,Math.floor(Date.now()/1000)+3600)
 const prep=(q,a=[])=>({bind:(...v)=>prep(q,v),first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)})
 const db={prepare:prep,batch:async xs=>{const out=[];for(const x of xs)out.push(await x.all());return out}}
 const legacyId='77777777-7777-4777-8777-777777777777'
 sql.prepare("INSERT INTO lead_v2 VALUES(?,?,'Klient Starszy','old-rem@example.invalid','Dębica','kuchnia','Starszy rekord bez reminderNote','manual')").run(legacyId,Date.now())
 // Starszy zapis w JSON bez pola reminderNote
 sql.prepare("INSERT INTO lead_work(lead_id,revision,status,notes,reminder,meeting,archived,history) VALUES(?,1,'W trakcie rozmowy','Prywatna notatka klienta','2027-09-02',?,0,'[]')").run(legacyId,JSON.stringify({reminderTime:'09:15',date:'',time:'',duration:60,town:'',address:'',description:'',state:'',buffer:0,installs:[]}))
 const env={STAGE_MODE:'test',VIKI_PUBLIC_PREVIEW:'true',ADMIN_PASSWORD:'secret-admin-pass-1234',RATE_SECRET:'rate-secret-1234',DB:db,ASSETS:{fetch:async()=>new Response('',{status:404})}}
 let studioRes=await worker.fetch(new Request('https://example.invalid/api/admin/studio',{headers:{Cookie:'viki_session='+sess}}),env)
 assert.equal(studioRes.status,200)
 let task=(await studioRes.json()).tasks.find(x=>x.id===legacyId)
 assert.equal(task.reminder,'2027-09-02')
 assert.equal(task.reminderTime,'09:15')
 assert.equal(task.reminderNote,null)
 // Zapis opcjonalnego reminderNote bez ruszania notes
 const baseMeeting={date:'',time:'',duration:60,town:'',address:'',description:'',state:'',buffer:0,installs:[]}
 const tooLong=await saveWork(db,{id:legacyId,revision:1,status:'W trakcie rozmowy',notes:'Prywatna notatka klienta',reminder:'2027-09-02',archived:false,meeting:{...baseMeeting,reminderTime:'09:15',reminderNote:'x'.repeat(241)}})
 assert.equal(tooLong.status,400)
 const saved=await saveWork(db,{id:legacyId,revision:1,status:'W trakcie rozmowy',notes:'Prywatna notatka klienta',reminder:'2027-09-02',archived:false,meeting:{...baseMeeting,reminderTime:'09:15',reminderNote:'  Oddzwonić w sprawie próbki dębu  '}})
 assert.equal(saved.revision,2)
 let [lead]=await listInquiries(db,{lead:legacyId})
 assert.equal(lead.notes,'Prywatna notatka klienta')
 assert.equal(lead.meeting.reminderNote,'Oddzwonić w sprawie próbki dębu')
 // Starszy klient zapisujący sprawę bez pola reminderNote nie kasuje zapisanego opisu przy zachowaniu tej samej daty
 const kept=await saveWork(db,{id:legacyId,revision:2,status:'W trakcie rozmowy',notes:'Zaktualizowana notatka prywatna',reminder:'2027-09-02',archived:false,meeting:{...baseMeeting,reminderTime:'09:15'}})
 assert.equal(kept.revision,3)
 ;[lead]=await listInquiries(db,{lead:legacyId})
 assert.equal(lead.notes,'Zaktualizowana notatka prywatna')
 assert.equal(lead.meeting.reminderNote,'Oddzwonić w sprawie próbki dębu')
 // /api/admin/studio zwraca reminderNote
 studioRes=await worker.fetch(new Request('https://example.invalid/api/admin/studio',{headers:{Cookie:'viki_session='+sess}}),env)
 task=(await studioRes.json()).tasks.find(x=>x.id===legacyId)
 assert.equal(task.reminderNote,'Oddzwonić w sprawie próbki dębu')
 // Usunięcie przypomnienia czyści także reminderTime i reminderNote, zachowując prywatną notatkę
 const cleared=await saveWork(db,{id:legacyId,revision:3,status:'W trakcie rozmowy',notes:'Zaktualizowana notatka prywatna',reminder:'',archived:false,meeting:{...baseMeeting,reminderTime:'',reminderNote:''}})
 assert.equal(cleared.revision,4)
 ;[lead]=await listInquiries(db,{lead:legacyId})
 assert.equal(lead.reminder,'')
 assert.equal(lead.meeting.reminderTime,'')
 assert.equal(lead.meeting.reminderNote,undefined)
 assert.equal(lead.notes,'Zaktualizowana notatka prywatna')
 sql.close()
})
test('Powód zamknięcia: zapis innej decyzji ignoruje roboczy powód i zachowuje wcześniejszy zapisany powód oraz historię',async()=>{
 const sql=new DatabaseSync(':memory:')
 for(const f of ['001-init','005-inquiry-v2','006-workshop-and-project','008-leads','012-delivery','014-cases'])sql.exec(readFileSync(f+'.sql','utf8'))
 const prep=(q,a=[])=>({bind:(...v)=>prep(q,v),first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)})
 const db={prepare:prep,batch:async xs=>{const out=[];for(const x of xs)out.push(await x.all());return out}}
 const id='66666666-6666-4666-8666-666666666666'
 sql.prepare("INSERT INTO lead_v2 VALUES(?,?,'Klient Powód','p@example.invalid','Dębica','kuchnia','Zapytanie testowe','manual')").run(id,Date.now())
 const emptyMeeting={date:'',time:'',duration:60,town:'Dębica',address:'',description:'',state:'',buffer:0,installs:[]}
 // 1. Zapis innej decyzji niż Zamknięte nie może zapisać roboczego powodu
 const s1=await saveWork(db,{id,revision:0,status:'Wysłana wycena',notes:'',reminder:'',archived:false,meeting:emptyMeeting,meta:{quote:'14000',order:'',priority:'',reason:'roboczy powód nie do zapisu',contact:'',review:false}})
 assert.equal(s1.revision,1)
 let [lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'Wysłana wycena')
 assert.equal(lead.meta.reason,'')
 // 2. Walidacja długości powodu nadal działa
 const bad=await saveWork(db,{id,revision:1,status:'Zamknięte',notes:'',reminder:'',archived:false,meeting:emptyMeeting,meta:{quote:'14000',order:'',priority:'',reason:'x'.repeat(241),contact:'',review:false}})
 assert.equal(bad.status,400)
 // 3. Zapis Rezygnacji (Zamknięte) zachowuje powód w karcie i historii
 const s2=await saveWork(db,{id,revision:1,status:'Zamknięte',notes:'',reminder:'',archived:false,meeting:emptyMeeting,meta:{quote:'14000',order:'',priority:'',reason:'za wysoka wycena',contact:'',review:false}})
 assert.equal(s2.revision,2)
 ;[lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'Zamknięte')
 assert.equal(lead.meta.reason,'za wysoka wycena')
 assert.ok(lead.history.some(h=>h.status==='Zamknięte'&&h.closureReason==='za wysoka wycena'))
 // 4. Po ponownym otwarciu zapis innej decyzji nie nadpisuje ani nie kasuje wcześniejszego zapisanego powodu i historii
 const s3=await saveWork(db,{id,revision:2,status:'Wysłana wycena',notes:'',reminder:'',archived:false,meeting:emptyMeeting,meta:{quote:'14000',order:'',priority:'',reason:'',contact:'',review:false}})
 assert.equal(s3.revision,3)
 const s4=await saveWork(db,{id,revision:3,status:'W realizacji',notes:'',reminder:'',archived:false,meeting:emptyMeeting,meta:{quote:'14000',order:'13500',priority:'',reason:'roboczy po wznowieniu',contact:'',review:false}})
 assert.equal(s4.revision,4)
 ;[lead]=await listInquiries(db,{lead:id})
 assert.equal(lead.status,'W realizacji')
 assert.equal(lead.meta.reason,'za wysoka wycena')
 assert.ok(lead.history.some(h=>h.status==='Zamknięte'&&h.closureReason==='za wysoka wycena'))
 sql.close()
})
