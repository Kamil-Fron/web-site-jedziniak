import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'

const dir=mkdtempSync(join(tmpdir(),'viki-inquiry-delete-')),password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_DATA_DIR:dir,VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']})
try{
 const base=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
 const login=await fetch(base+'/api/login',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password})})
 assert.equal(login.status,200)
 const auth={Origin:base,Cookie:login.headers.get('set-cookie').split(';')[0]}
 const endpoint='/api/admin/inquiries-v2'
 const remove=(id,headers=auth)=>fetch(base+endpoint+'/'+id,{method:'DELETE',headers})
 assert.equal((await fetch(base+'/api/categories')).status,200)
 assert.equal((await fetch(base+'/api/refresh-categories')).status,404)
 const legacy=await fetch(base+'/api/contact',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({name:'QA legacy',email:'qa@example.invalid',message:'Syntetyczny zapis kontrolny.'})})
 assert.equal(legacy.status,410)
 assert.equal((await fetch(base+'/api/admin/inbox',{headers:auth})).status,200)

 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==','base64')
 const create=async()=>{
  const id=randomUUID(),form=new FormData()
  for(const [key,value] of Object.entries({requestId:id,name:'Test V2',email:'test@example.invalid',message:'Próbne zapytanie do usunięcia.',category:'kuchnia',dimensions:'120 x 100 cm'}))form.append(key,value)
  form.append('photos',new Blob([png],{type:'image/png'}),'qa.png')
  assert.equal((await fetch(base+'/api/v2/inquiry',{method:'POST',headers:{Origin:base},body:form})).status,201)
  return id
 }
 const id=await create(),other=await create()
 const list=async id=>(await (await fetch(base+endpoint+'?lead='+id,{headers:auth})).json())
 const [item]=await list(id)
 assert.equal(item.files.length,1)
 const marked=await fetch(base+endpoint+'/opened',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({id})})
 assert.equal(marked.status,200)
 assert.equal((await list(id))[0].status,'Do kontaktu')
 const file=endpoint+'/'+id+'/'+item.files[0]
 assert.equal((await fetch(base+file,{headers:auth})).status,200)
 assert.equal((await remove(id,{Origin:base})).status,401)
 assert.equal((await remove('not-a-uuid')).status,404)
 assert.equal((await remove(randomUUID())).status,404)
 assert.equal((await remove(id)).status,200)
 assert.equal((await remove(id)).status,404)
 assert.equal((await fetch(base+file,{headers:auth})).status,404)
 assert.deepEqual(await list(id),[])
 assert.equal((await list(other)).length,1)
 const db=new DatabaseSync(join(dir,'test.sqlite'),{readOnly:true})
 try{
  for(const t of ['lead_delivery','lead_work','lead_context','inquiry_detail_v3','lead_file_v2'])
   assert.equal(db.prepare('SELECT count(*) AS n FROM '+t+' WHERE lead_id=?').get(id).n,0)
 }finally{db.close()}
 console.log('OK: 200 przy usunięciu, 404 dla nieistniejącego i powtórki, prywatny plik usunięty, zachowana druga sprawa i API starego kontaktu')
}finally{server.kill()}
