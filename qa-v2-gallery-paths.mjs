import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'

const password=randomUUID()
const server=spawn(process.execPath,['stage-local.mjs'],{
 env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-gallery-paths-')),VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},
 stdio:['ignore','pipe','inherit']
})
let browser
try{
 const baseURL=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 const ctx=await browser.newContext({baseURL,viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 const guest=await browser.newContext({baseURL})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
 await guest.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
 assert.equal((await ctx.request.post('/api/login',{headers:{Origin:baseURL},data:{username:'admin',password}})).status(),200)
 const page=await ctx.newPage(),pub=await guest.newPage()
 const gallery=()=>guest.request.get('/api/gallery').then(r=>r.json())
 const adminRows=()=>ctx.request.get('/api/gallery?mode=full').then(r=>r.json())
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 let confirmCount=0
 page.on('dialog',d=>{assert.equal(d.type(),'confirm');++confirmCount;return d.accept()})
 await page.goto('/admin/dashboard.html#galeria')
 const list=page.locator('#gallery-list'), picker=page.locator('#upload-form input[type=file]')
 const add=page.locator('#portfolio-add'), submit=page.locator('#upload-submit')
 const image=async (color,i)=>{
  const data=await page.evaluate(([color,i])=>{
   const c=document.createElement('canvas');c.width=640;c.height=450
   const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,640,450);x.fillStyle='white';x.fillText('Galeria '+i,80,70)
   return c.toDataURL('image/png').split(',')[1]
  },[color,i])
  return {name:'synthetic-'+i+'.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')}
 }
 const files=await Promise.all(['#445577','#287068','#897442','#188e93','#376712'].map(image))
 const save=async ()=>{
  const res=page.waitForResponse(r=>r.url().endsWith('/api/upload')&&r.request().method()==='POST')
  await submit.click()
  const response=await res
  assert.equal(response.status(),201)
  await list.waitFor()
  return response.json()
 }

 // Two files form one private draft and neither direct images nor the project are public yet.
 await add.click()
 await page.selectOption('#upload-category','kuchnia')
 await page.selectOption('#destination','new')
 await page.locator('[name=projectTitle]').fill('Kuchnia QA galeria')
 await picker.setInputFiles(files.slice(0,2))
 const initial=await save()
 assert.equal(initial.length,2)
 const draft=list.locator('.portfolio-project').filter({hasText:'Kuchnia QA galeria'})
 await draft.getByText('Szkic',{exact:true}).waitFor()
 assert.match(await draft.innerText(),/2 zdjęcia/)
 const first=(await adminRows()).find(x=>x.id===initial[0].id)
 const projectURL='/realizacje/'+first.project.slug
 assert.deepEqual(await gallery(),[])
 for(const image of initial)assert.equal((await guest.request.get(image.src)).status(),404)
 assert.equal((await guest.request.get(projectURL)).status(),404)

 // Publish via the actual editor then append a single image to that public project.
 await draft.getByRole('button',{name:'Edytuj realizację: Kuchnia QA galeria'}).click()
 const editor=page.getByRole('dialog',{name:'Edycja realizacji'})
 await editor.locator('form > .check input').check()
 await editor.getByRole('button',{name:'Zapisz realizację',exact:true}).click()
 await editor.waitFor({state:'detached'})
 await page.locator('[data-portfolio-view=public]').click()
 await draft.getByText('Na stronie',{exact:true}).waitFor()
 assert.equal((await guest.request.get(projectURL)).status(),200)
 await draft.getByRole('button',{name:'Dodaj zdjęcia do: Kuchnia QA galeria'}).click()
 assert.equal(await page.locator('#destination').inputValue(),first.project.id)
 await picker.setInputFiles(files[2])
 const appended=await save()
 assert.equal(appended.length,1)
 await draft.getByText(/3 zdjęcia/).waitFor()
 const isProject=(await gallery()).filter(x=>x.project?.id===first.project.id)
 assert.deepEqual(isProject.map(x=>x.id).sort(),[...initial, ...appended].map(x=>x.id).sort())
 assert.equal(isProject.find(x=>x.project.position===0).id,initial[0].id)

 // Loose public images remain distinct entries even when uploaded simultaneously.
 await add.click()
 await page.selectOption('#destination','')
 await picker.setInputFiles(files.slice(3))
 const loose=await save()
 assert.equal(loose.length,2)
 await list.getByRole('heading',{name:'Pojedyncze zdjęcia prac'}).waitFor()
 const looseSet=new Set(loose.map(x=>x.id))
 const loosePublic=(await gallery()).filter(x=>looseSet.has(x.id))
 assert.equal(loosePublic.length,2)
 assert(loosePublic.every(x=>!x.project))
 assert.equal(confirmCount,1)
 await pub.goto('/galeria.html?kategoria=kuchnia')
 await pub.locator('#gallery-all > .studio-photos figure').first().waitFor()
 for(const image of loose)assert.equal((await guest.request.get(image.src)).status(),200)
 assert.deepEqual(errors,[])
 console.log('OK Galeria: 2 pliki w szkicu, prywatne URL, publikacja szkicu, 1 zdjęcie w istniejącej realizacji, 2 zdjęcia bez grupowania')
}finally{
 await browser?.close()
 server.kill()
}
