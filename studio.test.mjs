import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {googlePost,instagramPost,prepareCopy} from './publication-adapters.mjs'
import {collect,notifyInquiry,retryDelivery,listInquiries} from './inquiries-v2.mjs'
import worker from './worker.mjs'
import {publicSettings,warsawDay} from './site-settings.mjs'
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
