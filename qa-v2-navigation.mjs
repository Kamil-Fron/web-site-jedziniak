import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'

const suppliedUrl=process.env.VIKI_NAV_QA_URL
const server=suppliedUrl?null:spawn(process.execPath,['stage-local.mjs'],{
 env:{...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync(join(tmpdir(),'viki-nav-')),
  VIKI_PORT:'0',VIKI_SHOW_LOCAL_PASSWORD:'0'},stdio:['ignore','pipe','inherit']
})
let browser
try{
 const baseURL=suppliedUrl||(await once(server.stdout,'data'))[0].toString().trim().split(' ')[1]
 if(!suppliedUrl)assert.match(baseURL,/^http:\/\/127\.0\.0\.1:\d+$/)
 browser=await chromium.launch({channel:process.env.VIKI_CHROMIUM==='1'?undefined:'chrome'})
 for(const width of [320,390,800,1280,1440,1600,1920]){
  const page=await browser.newPage({baseURL,viewport:{width,height:900},reducedMotion:'reduce'})
  page.setDefaultTimeout(7500)
  const menu=async(home=false)=>{
   const button=page.locator('.vm-menu')
   const mobile=await button.isVisible()
   if(mobile)await button.click()
   const links=page.locator(mobile?'#vm-dialog nav a':'.vm-nav nav a')
   const expected=home?['Oferta','Pracownia','Kontakt']:['Oferta','Realizacje','Pracownia','Kontakt'];
   assert.deepEqual((await links.allTextContents()).slice(0,expected.length),expected);
   if(home)assert.equal(await links.filter({hasText:/^Realizacje$/}).count(),0);
   else assert.equal(await links.nth(1).getAttribute('href'),'/galeria.html');
   if(mobile)await page.locator('#vm-dialog button').click()
  }
  const size=async locator=>await locator.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const response=await page.goto('/')
  assert.equal(response.status(),200)
  await menu(true)
  assert.ok(await page.locator('#offer').evaluate(offer=>Boolean(offer.compareDocumentPosition(document.querySelector('#home-projects'))&Node.DOCUMENT_POSITION_FOLLOWING)))
  assert.equal(await page.locator('.vm-hero .vm-links').getByRole('link',{name:/Zobacz realizacje/}).getAttribute('href'),'/galeria.html')
  const about=page.locator('#about h2')
  const homeSize=await size(about)
  const offer=page.locator('#offer')
  const sections=['#home-projects-title','#process h2','#materialy-viki h2','#contact h2','#testimonials h2']
  const sectionSizes=await Promise.all(sections.map(selector=>size(page.locator(selector))))
  if(width>760)assert.deepEqual(sectionSizes,sections.map(()=>homeSize))
  else assert.deepEqual(sectionSizes,[32,32,Math.max(35,width*.1),Number(Math.max(35,width*.102).toFixed(3)),32])
  const headingStyles=await page.locator('#main h2, #main h3').evaluateAll(nodes=>nodes.map(el=>{
   const s=getComputedStyle(el)
   return {primary:s.fontFamily.split(',')[0].replaceAll('"',''),weight:s.fontWeight}
  }))
  if(width>760)assert.ok(headingStyles.every(s=>s.primary==='Cormorant Garamond'&&s.weight==='500'))
  else assert.match(await about.evaluate(el=>getComputedStyle(el).fontFamily),/^Georgia,/)
  assert.equal(await page.locator('#materialy-viki h2 i').evaluate(el=>getComputedStyle(el).fontStyle),'italic')
  assert.equal(await page.locator('#contact h2 i').evaluate(el=>getComputedStyle(el).fontStyle),'italic')
  const hero=page.locator('.vm-hero h1')
  assert.ok(await size(hero)>homeSize)
  assert.equal(await offer.locator('.of-lead h2:visible').first().textContent(),'Kuchnie')
  if(width>760)assert.equal(await size(offer.locator('.of-lead h2:visible')),homeSize)
  if(width<=760)assert.ok(await size(offer.locator('.of-lead h2:visible'))<=36)
  const salon=offer.locator('[data-select]').filter({hasText:'Salon'})
  await salon.click()
  assert.equal(await offer.locator('.of-lead h2:visible').textContent(),'Salon')
  assert.equal(await offer.locator('.of-lead a:visible').getAttribute('href'),'/galeria.html?kategoria=salon')
  await fits()
  const cta=page.locator('#about').getByRole('link',{name:/Zobacz realizacje/})
  await cta.click()
  await page.waitForURL('**/galeria.html')
  const title=page.locator('#main h1')
  assert.match(await title.textContent(),/^Realizacje pracowni$/)
  if(width>760)assert.equal(await size(title),homeSize)
  else assert.ok(Math.abs(await size(title)-Math.max(34,width*.09))<.2)
  await menu()
  await fits()
  const offerLink=page.locator('.vm-nav nav a').first()
  assert.equal(await offerLink.getAttribute('href'),'/index.html#offer')
  const variant=await page.goto('/design/realizacje-02')
  assert.equal(variant.status(),200)
  assert.equal(await page.locator('.gr-compare').count(),1)
  if(width===1440){
   assert.equal((await page.goto('/design/kontakt-02')).status(),200)
   assert.equal(await size(page.locator('#contact h2')),67.68)
  }
  await page.close()
  console.log('NAV/TYPE OK · '+width+'px')
 }
} finally{
 await browser?.close()
 server?.kill()
}
