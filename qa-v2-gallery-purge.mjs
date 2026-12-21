import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {chromium} from 'playwright'
import {newPhotoArchiveToken, runTrashRetention, trashCron} from './gallery-trash.mjs'
import worker from './worker.mjs'

const dir=mkdtempSync(join(tmpdir(),'viki-purge-gallery-')),password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
let db,browser
try{
 const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
 const headers={Origin:base,'Content-Type':'application/json'}
 const call=(path,data,verb='POST',h=headers)=>fetch(base+path,{method:verb,headers:h,body:JSON.stringify(data)})
 const login=await call('/api/login',{username:'admin',password})
 assert.equal(login.status,200)
 const auth={...headers,Cookie:login.headers.get('set-cookie').split(';')[0]}
 const admin=(path,data,verb)=>call(path,data,verb,auth)
 db=new DatabaseSync(join(dir,'test.sqlite'))
 db.exec('PRAGMA foreign_keys=ON')
 const present=(t,column,id)=>!!db.prepare('SELECT 1 FROM '+t+' WHERE '+column+'=?').get(id)
 const asset=id=>id||randomUUID()
 const addPhoto=()=>{
  const filename=asset()+'.png', bytes=new Uint8Array(24)
  const {id}=db.prepare("INSERT INTO photos(filename,category,alt,mime) VALUES(?,'kuchnia','Syntetyczny test','image/png') RETURNING id").get(filename)
  db.prepare('INSERT INTO photo_bytes VALUES(?,?)').run(filename,bytes)
  db.prepare('INSERT INTO image_previews VALUES(?,?)').run(filename,bytes)
  db.prepare('INSERT INTO image_keys VALUES(?,?)').run(filename,randomUUID())
  return {id,filename}
 }
 const addProject=(label,images)=>{
  const id=randomUUID()
  db.prepare("INSERT INTO projects VALUES(?,?,'kuchnia',?,'{}',1,1)").run(id,label,label)
  for(const [position,p] of images.entries())db.prepare('INSERT INTO project_photos VALUES(?,?,?)').run(p.filename,id,position)
  return id
 }
 const media=(action,id)=>admin('/api/admin/media',{action,ids:[id]},'PUT')
 const projectArchive=(id,revision,action='archive')=>admin('/api/admin/projects/archive',{id,revision,action},'PUT')
 const purge=(kind,id,token,action='purge',confirm=true)=>admin('/api/admin/gallery-trash',{kind,id,token,action,confirm})
 const archivedToken=id=>db.prepare('SELECT archived_at FROM photo_archive WHERE photo=?').get(id)?.archived_at
 const noAsset=p=>{
  assert(!present('photos','id',p.id))
  for(const table of ['photo_bytes','image_previews','image_keys','project_photos'])assert(!present(table,'filename',p.filename),table)
  assert(!present('photo_archive','photo',p.id))
 }
 const yesAsset=p=>{
  assert(present('photos','id',p.id))
  for(const table of ['photo_bytes','image_previews','image_keys'])assert(present(table,'filename',p.filename),table)
 }
 const solo=addPhoto(),other=addPhoto()
 assert.equal((await call('/api/admin/gallery-trash',{kind:'photo',id:solo.id,token:1,action:'inspect'})).status,401)
 assert.equal((await purge('photo',solo.id,1)).status,409)
 assert.equal((await media('archive',solo.id)).status,200)
 const old=archivedToken(solo.id)
 assert.equal((await purge('photo',solo.id,old,'purge',false)).status,400)
 assert.equal((await call('/api/admin/gallery-trash',{kind:'photo',id:solo.id,token:old,action:'purge',confirm:true},'POST',{...auth,Origin:'https://example.invalid'})).status,403)
 assert.equal((await media('restore',solo.id)).status,200)
 assert.equal((await purge('photo',solo.id,old)).status,409)
 assert.equal((await media('archive',solo.id)).status,200)
 const current=archivedToken(solo.id)
 assert.notEqual(current,old)
 assert.equal((await purge('photo',solo.id,old)).status,409)
 db.prepare('INSERT INTO post_drafts VALUES(?,?,?,?)').run('synthetic-draft','Opis',JSON.stringify([solo.id]),0)
 const blocked=await (await purge('photo',solo.id,current,'inspect')).json()
 assert.match(blocked.blockers[0],/szkicu publikacji/)
 assert.equal((await purge('photo',solo.id,current)).status,409)
 yesAsset(solo)
 db.prepare('DELETE FROM post_drafts WHERE id=?').run('synthetic-draft')
 const removed=await purge('photo',solo.id,current)
 assert.equal(removed.status,200);assert.deepEqual(await removed.json(),{ok:true,photos:1})
 noAsset(solo);yesAsset(other)
 assert.equal((await purge('photo',solo.id,current)).status,409)


 const racing=addPhoto()
 assert.equal((await media('archive',racing.id)).status,200)
 const raceToken=archivedToken(racing.id)
 const [pR,rR]=await Promise.all([purge('photo',racing.id,raceToken),media('restore',racing.id)])
 assert.equal(rR.status,200)
 const restore=await rR.json()
 if(pR.status===200){assert.equal(restore.changed,0);noAsset(racing)}
 else{assert.equal(pR.status,409);assert.equal(restore.changed,1);yesAsset(racing);assert.equal(archivedToken(racing.id),undefined)}
 const a=addPhoto(),b=addPhoto(),c=addPhoto(),detached=addPhoto()
 const project=addProject('synthetic-project',[a,b]),different=addProject('unrelated-project',[c])
 db.prepare('INSERT INTO detached VALUES(?,?)').run(detached.id,project)
 db.prepare('INSERT INTO photo_archive VALUES(?,?)').run(detached.id,Date.now()-1)
 assert.equal((await purge('project',project,1)).status,409)
 assert.equal((await projectArchive(project,1)).status,200)
 assert.equal((await projectArchive(project,2,'restore')).status,200)
 assert.equal((await purge('project',project,2)).status,409)
 assert.equal((await projectArchive(project,3)).status,200)
 assert.equal((await purge('project',project,4)).status,409)
 yesAsset(a);yesAsset(b);yesAsset(detached);yesAsset(c)
 assert.equal((await purge('photo',detached.id,archivedToken(detached.id))).status,200)
 noAsset(detached)
 db.prepare('INSERT INTO page_covers VALUES(?,?)').run('home',a.id)
 assert.equal((await purge('project',project,4)).status,409)
 yesAsset(a);yesAsset(b);yesAsset(c)
 db.prepare('DELETE FROM page_covers WHERE slot=?').run('home')
 const final=await purge('project',project,4)
 assert.equal(final.status,200,await final.clone().text());assert.deepEqual(await final.json(),{ok:true,photos:2})
 assert(!present('projects','id',project));assert(present('projects','id',different))
 noAsset(a);noAsset(b);yesAsset(c);yesAsset(other)

 const policyPath='/api/admin/gallery-trash-retention'
 const policy=async()=>await (await fetch(base+policyPath,{headers:auth})).json()
 assert.equal((await fetch(base+policyPath)).status,401)
 const start=await policy()
 assert.deepEqual(start,{policy:{enabled:false,days:30,since:null,token:''},automationReady:false})
 assert.equal((await admin(policyPath,{enabled:true,days:0,token:''},'PUT')).status,400)
 const set=await admin(policyPath,{enabled:true,days:7,token:''},'PUT')
 assert.equal(set.status,200);const configured=await set.json()
 assert(configured.policy.since>Date.now()-1000)
 assert.equal(configured.automationReady,false)
 assert.equal((await admin(policyPath,{enabled:true,days:8,token:''},'PUT')).status,409)
 for(const path of ['/api/site-settings','/api/admin/settings']){
  const r=await fetch(base+path,{headers:auth})
  assert.equal(r.status,200);assert(!JSON.stringify(await r.json()).includes('trashRetention'))
 }
 const prep=(sql,vals=[])=>({
  bind:(...xs)=>prep(sql,xs),
  first:()=>db.prepare(sql).get(...vals),
  all:()=>({results:db.prepare(sql).all(...vals)})
 })
 const adapter={prepare:prep,batch:async stmts=>{
  db.exec('BEGIN');try{const results=stmts.map(stmt=>stmt.all());db.exec('COMMIT');return results}
  catch(e){db.exec('ROLLBACK');throw e}
 }};
 const oldImage=addPhoto(),newImage=addPhoto(),activeImage=addPhoto(),blockedImage=addPhoto();
 const manualOnlyProject=addProject('old-trash-project',[oldImage]),newProject=addProject('new-trash-project',[newImage]);
 const since=configured.policy.since,simulatedNow=since+8*86400000;
 const markProject=(id,at)=>db.prepare("UPDATE projects SET published=0,details=json_object('_archive',json_object('at',?,'wasPublished',1)),revision=2 WHERE id=?").run(at,id);
 markProject(manualOnlyProject,since-2000);markProject(newProject,since+2000);
 db.prepare('INSERT INTO photo_archive VALUES(?,?)').run(blockedImage.id,newPhotoArchiveToken(since+3000))
 db.prepare('INSERT INTO post_drafts VALUES(?,?,?,?)').run('scheduled-blocker','Opis',JSON.stringify([blockedImage.id]),0)
 const dry=await runTrashRetention(adapter,{STAGE_MODE:'test'},{now:simulatedNow})
 assert.deepEqual(dry,{dryRun:true,scanned:2,eligible:1,blocked:1,removed:0,more:false})
 assert.equal((await admin(policyPath,{})).status,200)
 await worker.scheduled({cron:trashCron,scheduledTime:simulatedNow},{DB:adapter,STAGE_MODE:'test',VIKI_TRASH_CRON_ENABLED:'true'})
 await worker.scheduled({cron:trashCron,scheduledTime:simulatedNow},{DB:adapter,STAGE_MODE:'production'})
 yesAsset(newImage);yesAsset(oldImage);yesAsset(activeImage);yesAsset(blockedImage);
 await worker.scheduled({cron:trashCron,scheduledTime:simulatedNow},{DB:adapter,STAGE_MODE:'production',VIKI_TRASH_CRON_ENABLED:'true'})
 noAsset(newImage);yesAsset(oldImage);yesAsset(activeImage);yesAsset(blockedImage);
 assert(present('projects','id',manualOnlyProject))
 assert(!present('projects','id',newProject))
 const disable=await admin(policyPath,{enabled:false,days:7,token:configured.policy.token},'PUT')
 assert.equal(disable.status,200)
 assert.equal((await runTrashRetention(adapter,{STAGE_MODE:'production',VIKI_TRASH_CRON_ENABLED:'true'},{now:simulatedNow,dryRun:false})).scanned,0)
 console.log('OK polityka: domyślnie wyłączona, prywatny zapis, bez uruchamiania na TEST V2, tylko przyszłe wpisy, sucha próba oraz ograniczony przebieg syntetyczny');

 const uiPhoto=addPhoto();
 assert.equal((await media('archive',uiPhoto.id)).status,200);
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'});
 const ctx=await browser.newContext({baseURL:base,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await ctx.addInitScript(()=>localStorage.setItem('viki.guide.done.1','1'));
 assert.equal((await ctx.request.post('/api/login',{headers:{Origin:base},data:{username:'admin',password}})).status(),200);
 const page=await ctx.newPage();page.setDefaultTimeout(10000);
 await page.goto('/admin/dashboard.html#galeria');
 await page.locator('#bulk summary').click();
 await page.locator('#trash').check();
 const row=page.locator('[data-photo="'+uiPhoto.id+'"]');
 const removeButton=row.getByRole('button',{name:'Usuń na stałe zdjęcie '+uiPhoto.id});
 let accept=false,confirmed=0;
 page.on('dialog',d=>{assert.match(d.message(),/nie można cofnąć/i);confirmed++;return accept?d.accept():d.dismiss()});
 await removeButton.click();
 await page.waitForFunction(id=>!document.querySelector('[data-photo="'+id+'"] button.danger').disabled,uiPhoto.id);
 assert.equal(confirmed,1);yesAsset(uiPhoto);
 const retention=page.locator('.trash-retention');
 await retention.locator('summary').click();
 await retention.getByRole('status').getByText(/sprzątanie jest nieaktywne/).waitFor();
 await retention.getByRole('button',{name:'Sprawdź bez usuwania'}).click();
 await retention.getByRole('status').getByText(/Nic nie usunięto/).waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 accept=true;
 await removeButton.click();
 await row.waitFor({state:'detached'});
 assert.equal(confirmed,2);noAsset(uiPhoto);
 console.log('OK Chrome 390 px: anulowanie i świadome trwałe usunięcie, nieaktywna automatyzacja i niekasujący podgląd');
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
 console.log('OK kosz: wyłącznie jawna zgoda, login i pochodzenie; stare tokeny po przywróceniu; osobne stare zdjęcia; blokady szkicu i okładki; atomowy zapis, dane poza koszem nietknięte')
}finally{db?.close();await browser?.close();server.kill()}
