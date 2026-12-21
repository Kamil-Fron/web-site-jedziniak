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
 env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-project-trash-')),VIKI_PORT:'0',VIKI_LOCAL_PASSWORD:password,VIKI_SHOW_LOCAL_PASSWORD:'0'},
 stdio:['ignore','pipe','inherit']
})
let browser
try{
 const baseURL=(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 for(const width of [390,1366]){
  const ctx=await browser.newContext({baseURL,viewport:{width,height:844},hasTouch:width===390,isMobile:width===390,reducedMotion:'reduce'})
  const guestCtx=await browser.newContext({baseURL})
  for(const scope of [ctx,guestCtx])await scope.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
  const api=ctx.request,guest=guestCtx.request,headers={Origin:baseURL}
  assert.equal((await api.post('/api/login',{headers,data:{username:'admin',password}})).status(),200)
  const page=await ctx.newPage(),errors=[]
  page.setDefaultTimeout(10000);page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>localStorage.setItem('viki.guide.done.1','1'))
  await page.goto('/admin/dashboard.html#galeria')
  let answer=false
  const confirmations=[]
  page.on('dialog',d=>{assert.equal(d.type(),'confirm');confirmations.push(d.message());return answer?d.accept():d.dismiss()})
  const list=page.locator('#gallery-list'),editor=page.getByRole('dialog',{name:'Edycja realizacji'})
  const projectCard=title=>list.locator('.portfolio-project').filter({hasText:title})
  const adminGallery=()=>api.get('/api/gallery?mode=full').then(r=>r.json())
  const publicGallery=()=>guest.get('/api/gallery').then(r=>r.json())
  const details=id=>adminGallery().then(rows=>rows.filter(r=>r.project?.id===id).sort((a,b)=>a.project.position-b.project.position))
  const change=(data,client=api,h=headers)=>client.put('/api/admin/projects/archive',{headers:h,data})
  const save=data=>api.post('/api/admin/projects',{headers,data})
  const media=data=>api.put('/api/admin/media',{headers,data})
  const settings=()=>guest.get('/api/site-settings?view=home').then(r=>r.json())
  const upload=async(destination,title,count,offset)=>{
   const multipart=new FormData()
   multipart.set('category','kuchnia');multipart.set('destination',destination)
   if(title)multipart.set('title',title)
   for(let i=0;i<count;i++){
    const png=await page.evaluate(([width,n])=>{
     const c=document.createElement('canvas');c.width=640;c.height=430
     const g=c.getContext('2d');g.fillStyle='#288565';g.fillRect(0,0,640,430);g.fillStyle='#fff';g.fillText('Syntetyczny kosz '+width+' '+n,45,75);return c.toDataURL('image/png').split(',')[1]
    },[width,offset+i])
    multipart.append('images',new File([Buffer.from(png,'base64')],'test-'+i+'.png',{type:'image/png'}))
   }
   return api.post('/api/upload',{headers,multipart})
  }
  const title='Opublikowana kuchnia QA '+width,draftTitle='Niepubliczny szkic QA '+width
  const seed=await upload('new',title,3,1)
  assert.equal(seed.status(),201)
  const [a,b,detached]=await seed.json()
  const draftSeed=await upload('new',draftTitle,1,4)
  assert.equal(draftSeed.status(),201)
  const [draftPhoto]=await draftSeed.json()
  const soloSeed=await upload('',null,2,5)
  assert.equal(soloSeed.status(),201)
  const [solo,soloArchived]=await soloSeed.json()
  assert.equal((await media({action:'archive',ids:[soloArchived.id]})).status(),200)
  const starting=await adminGallery()
  const project=starting.find(x=>x.id===a.id).project,draft=starting.find(x=>x.id===draftPhoto.id).project
  const payload={id:project.id,revision:project.revision,title,category:'kuchnia',ids:[b.id,a.id],remove:[detached.id],published:true,featured:true,featuredHome:true,
    summary:'Krótki opis',description:'Dłuższy opis',seoTitle:'Tytuł SEO',seoDescription:'Opis SEO',materials:'Dąb',
    compare:{label:'Przed i po',left:a.id,right:b.id},points:[{photo:a.id,x:25,y:30,label:'Frezowany uchwyt'}]}
  assert.equal((await save(payload)).status(),200)
  assert.equal((await api.put('/api/admin/cover',{headers,data:{slot:'contact',id:a.id}})).status(),200)
  const before=await details(project.id),draftBefore=await details(draft.id)
  const revision=before[0].project.revision,archiveData={id:project.id,revision,action:'archive'}
  const url='/realizacje/'+project.slug,draftUrl='/realizacje/'+draft.slug
  assert.equal((await guest.get(url)).status(),200)
  assert.equal((await guest.get(draftUrl)).status(),404)
  assert.equal((await guest.get(draftPhoto.src)).status(),404)
  assert.equal((await settings()).covers.contact.slug,project.slug)
  assert((await settings()).homeProjects.some(x=>x.slug===project.slug))
  assert.equal((await change(archiveData,guest)).status(),401)
  assert.equal((await change(archiveData,api,{Origin:'https://example.invalid'})).status(),403)
  await page.reload()
  const card=projectCard(title)
  await card.getByRole('button',{name:'Edytuj realizację: '+title}).click()
  const archiveButton=editor.getByRole('button',{name:'Przenieś realizację do kosza'})
  await archiveButton.click()
  assert((await editor.isVisible())&&(await guest.get(url)).status()===200)
  assert(confirmations.at(-1).includes(title))
  answer=true
  await archiveButton.click()
  await editor.waitFor({state:'detached'})
  await card.waitFor({state:'detached'})
  assert.equal((await guest.get(url)).status(),404)
  for(const x of [a,b]){
   assert.equal((await guest.get(x.src+'?size=small')).status(),404)
   assert.equal((await guest.head(x.src)).status(),404)
   assert.equal((await api.get(x.src)).status(),200)
  }
  assert(!(await publicGallery()).some(r=>r.project?.id===project.id))
  assert(!(await settings()).covers.contact)
  assert(!(await settings()).homeProjects.some(x=>x.slug===project.slug))
  assert.deepEqual((await (await api.get('/api/admin/library?ids='+a.id)).json()).items,[])
  assert.match(await (await api.post('/api/admin/facebook/publish',{headers,data:{photoIds:[a.id]}})).text(),/Nie można opublikować/)
  assert.equal((await change(archiveData)).status(),409)
  const current=(await details(project.id))[0].project
  assert.equal((await save({...payload,remove:[],revision})).status(),409)
  assert.equal((await save({...payload,remove:[],revision:current.revision})).status(),409)
  assert.equal((await upload(project.id,null,1,7)).status(),409)
  assert.equal((await media({action:'restore',ids:[detached.id]})).status(),409)
  assert.equal((await guest.get(solo.src)).status(),200)
  assert.equal((await guest.get(soloArchived.src)).status(),404)
  assert.equal((await guest.get(detached.src)).status(),404)
  await projectCard(draftTitle).getByRole('button',{name:'Edytuj realizację: '+draftTitle}).click()
  await archiveButton.click()
  await editor.waitFor({state:'detached'})
  await projectCard(draftTitle).waitFor({state:'detached'})
  await page.reload()
  await page.locator('#bulk summary').click()
  await page.getByLabel('Pokaż kosz').check()
  await list.getByRole('heading',{name:'Realizacje w koszu',exact:true}).waitFor()
  await list.getByRole('heading',{name:'Pojedyncze zdjęcia w koszu',exact:true}).waitFor()
  assert.match(await card.innerText(),/W koszu.*Po przywróceniu wróci na stronę/s)
  assert.match(await projectCard(draftTitle).innerText(),/Po przywróceniu nadal będzie szkicem/)
  assert(await list.locator('[data-photo="'+detached.id+'"]').isVisible())
  assert(await list.locator('[data-photo="'+soloArchived.id+'"]').isVisible())
  assert.equal(await list.locator('[data-photo="'+solo.id+'"]').count(),0)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const restore=card.getByRole('button',{name:'Przywróć realizację: '+title})
  answer=false;await restore.click()
  assert(confirmations.at(-1).includes('publicznej stronie'))
  assert.equal((await guest.get(url)).status(),404)
  answer=true;await restore.click()
  await card.getByText('Na stronie',{exact:true}).waitFor()
  assert.equal((await guest.get(url)).status(),200)
  assert.equal((await guest.get(detached.src)).status(),404)
  assert.equal((await guest.get(soloArchived.src)).status(),404)
  assert.equal((await settings()).covers.contact.slug,project.slug)
  assert((await settings()).homeProjects.some(x=>x.slug===project.slug))
  const omitRev=rows=>rows.map(r=>({...r,project:Object.fromEntries(Object.entries(r.project).filter(([k])=>k!=='revision'))}))
  assert.deepEqual(omitRev(await details(project.id)),omitRev(before))
  assert.deepEqual((await publicGallery()).filter(x=>x.project?.id===project.id).map(x=>x.id).sort(),[a.id,b.id].sort())
  assert.equal((await change({id:project.id,revision:current.revision,action:'restore'})).status(),409)
  await page.getByLabel('Pokaż kosz').check()
  await projectCard(draftTitle).getByRole('button',{name:'Przywróć realizację: '+draftTitle}).click()
  assert.match(confirmations.at(-1),/szkic niewidoczny/)
  await projectCard(draftTitle).getByText('Szkic',{exact:true}).waitFor()
  assert.equal((await guest.get(draftUrl)).status(),404)
  assert.equal((await guest.get(draftPhoto.src)).status(),404)
  assert.deepEqual(omitRev(await details(draft.id)),omitRev(draftBefore))
  assert.equal((await adminGallery()).filter(x=>x.project?.id===draft.id).length,1)
  assert.deepEqual(errors,[])
  await ctx.close();await guestCtx.close()
 }
 console.log('OK kosz realizacji (390/1366): anulowanie, sesja/Origin/rewizja, publiczne i szkice, zachowanie danych i osobnego kosza, podmiana okładek')
}finally{
 await browser?.close()
 server.kill()
}
