// Offline comparison only. No Cloudflare credentials, network requests or real database.
import {readFileSync,existsSync,mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {join,extname,resolve,sep} from 'node:path'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'
import worker from './worker.mjs'

const root=fileURLToPath(new URL('.',import.meta.url))
const db=new DatabaseSync(':memory:')
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'}
const origin='https://example.invalid'
const key=randomUUID().replaceAll('-','')+randomUUID().replaceAll('-','')
const prepare=(sql,values=[])=>({
 bind:(...args)=>prepare(sql,args),
 first:async()=>db.prepare(sql).get(...values),
 run:async()=>db.prepare(sql).run(...values),
 all:async()=>({results:db.prepare(sql).all(...values)})
})
const env={
 ADMIN_PASSWORD:randomUUID(),RATE_SECRET:randomUUID(),VIKI_PUBLIC_PREVIEW:'true',PUBLIC_ORIGIN:origin,
 DB:{prepare},
 ASSETS:{fetch:async req=>{
  const dir=join(root,'stage-public'),file=resolve(dir,'.'+new URL(req.url).pathname)
  return file.startsWith(dir+sep)&&types[extname(file)]&&existsSync(file)?
   new Response(req.method==='HEAD'?null:readFileSync(file),{headers:{'Content-Type':types[extname(file)]}}):new Response(null,{status:404})
 }}
}
const request=(STAGE_MODE,path,admin=false)=>worker.fetch(
 new Request(origin+path,{headers:admin?{Cookie:'viki_session='+key}:{}}),{...env,STAGE_MODE})
const blockers=[]
async function compareLayout(){
 const target=mkdtempSync('.qa-release-')
 console.log('Porównanie widoków',target)
 const browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 try{
  const baseline=new Map()
  for(const mode of ['test','production']){
   const ctx=await browser.newContext({baseURL:origin,reducedMotion:'reduce',serviceWorkers:'block'})
   const errors=new Set()
   await ctx.route('**/*',async route=>{
    const r=route.request(),u=new URL(r.url())
    if(u.origin!==origin)return route.abort()
    // No outgoing calls, no submissions. The comparison only reads pages and assets.
    if(r.method()!=='GET')return route.fulfill({status:204})
    const response=await request(mode,u.pathname+u.search)
    if(!response.ok)errors.add(u.pathname+' '+response.status)
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())})
   })
   const page=await ctx.newPage()
   page.setDefaultTimeout(10000)
   page.on('pageerror',e=>errors.add(e.message))
   for(const [width,height] of [[320,680],[390,844],[768,1024],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height})
    await page.goto('/')
    await page.locator('.vm-hero h1').waitFor()
    const layout=await page.evaluate(async()=>{
     await document.fonts.ready
     const img=document.querySelector('.vm-art picture img')
     await img.decode()
     const plan=['.vm-nav','.vm-hero','.vm-art','.vm-copy h1','.vm-links','.vm-control','#offer','#materialy-viki','#contact']
     const note=document.querySelector('#contact .form-note')
     return {note:note.textContent,image:img.currentSrc,overflow:document.documentElement.scrollWidth-innerWidth,boxes:plan.map(selector=>{
      const el=document.querySelector(selector),s=getComputedStyle(el),b=el.getBoundingClientRect()
      // Only TEST includes the extra instructional sentence. Compare the remaining content.
      const height=b.height-(selector==='#contact'?note.getBoundingClientRect().height:0)
      return [b.x,b.y,b.width,height,s.fontFamily,s.fontSize]
     })}
    })
    if(mode==='test')baseline.set(width,layout)
    const ref=baseline.get(width)
    const same=layout.boxes.every((box,i)=>box.every((v,j)=>typeof v==='number'?Math.abs(v-ref.boxes[i][j])<=1:v===ref.boxes[i][j]))
    verify(layout.note.includes('W wersji testowej')===(mode==='test')&&layout.note.includes('Załączniki trafiają do pracowni')&&layout.overflow<=1&&layout.image===ref.image&&same,mode+' · proporcje, kadr i typografia '+width+' px')
    if(!same)console.log(layout.boxes.map((box,i)=>[box,ref.boxes[i]]).filter(([a,b])=>JSON.stringify(a)!==JSON.stringify(b)))
    if([390,1366].includes(width))await page.screenshot({path:target+'/'+mode+width+'.png'})
   }
   await page.locator('.vm-control [data-next]').click()
   await page.locator('[data-index="2"][aria-pressed=true]').waitFor()
   if(mode==='production'){
    for(const path of ['/galeria.html','/kuchnia.html','/salon.html','/lazienka.html','/sypialnia.html','/inne.html','/wizytowka.html','/login']){
     await page.goto(path)
     await page.locator('h1').first().waitFor()
     if(path==='/login')await page.locator('#show-password').waitFor()
     else await page.locator('.vm-nav').waitFor()
     verify(!await page.getByText(/Wersja testowa|W wersji testowej/).count(),path+' · bez komunikatów testowych')
    }
   }
   await ctx.close()
   verify(!errors.size,mode+' · zasoby i skrypty '+[...errors].join(', '))
  }
 }finally{await browser.close()}
}
function verify(ok,note){
 console.log(ok?'OK':'STOP',note)
 if(!ok)blockers.push(note)
}
try{
 const local=readFileSync(join(root,'stage-local.mjs'),'utf8')
 const migrations=[...local.matchAll(/join\(root,'(\d{3}-[\w-]+\.sql)'\)/g)].map(m=>m[1])
 if(!migrations.length)throw Error('Brak lokalnych migracji')
 for(const name of migrations)db.exec(readFileSync(join(root,name),'utf8'))
 db.prepare('INSERT INTO sessions(id,expires) VALUES(?,?)').run(key,Math.floor(Date.now()/1000)+3600)
 const home=await request('test','/')
 const homeTestHtml=await home.text()
 verify(home.status===200&&/vm-hero/.test(homeTestHtml)&&/noindex/.test(home.headers.get('x-robots-tag'))&&!/rel=["']canonical["']/i.test(homeTestHtml),'TEST V2 · wzorzec, noindex i brak kanonicznego adresu produkcji')
 for(const path of ['/','/index.html','/galeria.html','/kuchnia.html','/salon.html','/lazienka.html','/sypialnia.html','/inne.html','/wizytowka.html']){
  const r=await request('production',path)
  const html=await r.text()
  const isHome=path==='/'||path==='/index.html'
  verify(r.ok&&(isHome?/vm-hero/:/vm-nav/).test(html),path+' · układ strony')
  const robots=html.match(/<meta[^>]+name=["']robots["'][^>]*>/ig)||[]
  verify(r.ok&&!/noindex/i.test((r.headers.get('x-robots-tag')||'')+robots.join('')),path+' · brak blokady indeksacji wydania')
  const expectedCanonical=origin+(isHome?'/':path)
  verify(html.includes(`<link rel="canonical" href="${expectedCanonical}">`)&&html.includes(`<meta property="og:url" content="${expectedCanonical}">`),path+' · canonical i og:url w profilu wydania')
  verify(!/images\.unsplash\.com/i.test(html),path+' · brak zewnętrznych hotlinków Unsplash')
  if(isHome)verify(html.includes('"@type":"LocalBusiness"')&&html.includes('"@type":"WebSite"'),path+' · JSON-LD LocalBusiness i WebSite')
 }
 for(const path of ['/api/admin/hero','/api/admin/materials']){
  const test=await request('test',path,true),prod=await request('production',path,true)
  verify(test.ok&&prod.ok,path+' · redakcja po zalogowaniu (TEST '+test.status+', profil wydania '+prod.status+')')
 }
 for(const path of ['/admin/dashboard.html','/api/admin/hero','/api/admin/materials','/api/admin/inquiries-v2','/api/admin/inquiries-v2/synthetic/file']){
  const r=await request('production',path)
  verify(path.startsWith('/admin/')?r.status===303&&r.headers.get('Location')==='/login':r.status===401,path+' · ochrona bez sesji')
 }
 for(const path of ['/login','/admin/dashboard.html']){
  const r=await request('production',path,true)
  verify(r.ok&&r.headers.get('cache-control')?.includes('no-store')&&r.headers.get('x-robots-tag')?.includes('noindex')&&
   r.headers.get('content-security-policy')?.includes("script-src 'self'")&&(await r.text()).includes('Strona publiczna'),path+' · nagłówki i informacja o wydaniu')
 }
 const robots=await request('production','/robots.txt')
 verify(robots.ok&&(await robots.text()).includes('Sitemap: '+origin+'/sitemap.xml'),'Adres mapy strony na właściwej domenie')
 for(const path of ['/design/hero-01','/design/hero-02','/design/hero-03']){
  verify((await request('test',path)).ok&&(await request('production',path)).status===404,path+' · tylko TEST')
 }
 for(const name of ['https://outside.example.invalid','https://qa.example.workers.dev','http://example.invalid']){
  const alt=await worker.fetch(new Request(name+'/'),{...env,STAGE_MODE:'production',PUBLIC_ORIGIN:name.includes('outside')?origin:name})
  const altHtml=await alt.text()
  verify(alt.ok&&/noindex/.test(alt.headers.get('x-robots-tag'))&&/noindex/.test(altHtml)&&!/rel=["']canonical["']/i.test(altHtml),name+' · blokada indeksowania')
 }
 await compareLayout()
 db.exec(`INSERT INTO photos(id,filename,category,alt,mime) VALUES(11,'example.png','kuchnia','Próba','image/png');
 INSERT INTO projects(id,slug,category,title,published) VALUES('sample','demo-v2-sample','kuchnia','DEMO',1);
 INSERT INTO project_photos VALUES('example.png','sample',0);
 INSERT INTO lead_v2 VALUES('qa',10,'DEMO V2 · Test','','','','Temat','manual')`)
 for(const path of ['/api/gallery','/api/admin/inquiries-v2']){
  const before=await request('test',path,true),after=await request('production',path,true)
  verify(before.ok&&after.ok&&(await before.json()).length===1&&(await after.json()).length===0,path+' · DEMO poza wydaniem')
 }
 const sitemap=await request('production','/sitemap.xml')
 verify(sitemap.ok&&!(await sitemap.text()).includes('demo-v2-sample')&&(await request('production','/realizacje/demo-v2-sample')).status===404,'Brak projektu DEMO w mapie i pod bezpośrednim adresem')
 console.log('Niespełnione kryteria profilu wydania:',blockers.length)
 if(blockers.length)process.exitCode=1
}finally{db.close()}
