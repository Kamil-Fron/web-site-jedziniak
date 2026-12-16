import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'

const {GITHUB_REF,CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,TEST_DB_ID:db,TEST_ORIGIN:origin,TEST_PREVIEW_PASSWORD:password}=process.env
const name='vikimeble-podglad-v2'
const cfg=JSON.parse(fs.readFileSync('wrangler.test.json','utf8'))
if(GITHUB_REF!=='refs/heads/develop'||!token||!password||!/^https:\/\/vikimeble-podglad-v2\.[a-z0-9-]+\.workers\.dev$/.test(origin)||!/^\w{32}$/.test(account)||!/^[-a-f0-9]{36}$/.test(db))throw Error('Missing staging configuration')
if(cfg.name!==name||cfg.vars.STAGE_MODE!=='test'||cfg.vars.FACEBOOK_PUBLISH_ENABLED!=='false'||!cfg.assets.run_worker_first||cfg.routes||cfg.route||cfg.preview_urls||cfg.d1_databases.length!==1||cfg.d1_databases[0].database_name!==name)throw Error('Unexpected configuration')
const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/'+name+'/settings',{headers:{Authorization:'Bearer '+token},redirect:'error'})
if(!response.ok)throw Error('Cannot confirm existing staging worker')
const bindings=(await response.json()).result.bindings
if(!bindings.some(b=>b.name==='DB'&&b.type==='d1'&&b.id===db)||bindings.some(b=>/TOKEN|MAIL|RESEND|OPENAI/.test(b.name))||!['PREVIEW_PASSWORD','ADMIN_PASSWORD','RATE_SECRET'].every(n=>bindings.some(b=>b.type==='secret_text'&&b.name===n)))throw Error('Unexpected staging bindings')
cfg.d1_databases[0].database_id=db
fs.writeFileSync('.v2.json',JSON.stringify(cfg),{flag:'wx'})
const env={...process.env}
delete env.TEST_PREVIEW_PASSWORD
const result=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','deploy','--config','.v2.json'],{env,stdio:'inherit'})
if(result.status!==0)throw Error('Deployment failed')
for(let i=0;i<6;i++){
 await wait(5000)
 const deny=await fetch(origin,{redirect:'manual'})
 if(deny.status!==401)throw Error('Preview protection failed')
 const home=await fetch(origin,{headers:{Authorization:'Basic '+Buffer.from('podglad:'+password).toString('base64')},redirect:'manual'})
 if(home.status===200&&home.headers.get('x-robots-tag')?.includes('noindex')&&(await home.text()).includes('VikiMeble')){
  const headers={Authorization:'Basic '+Buffer.from('podglad:'+password).toString('base64')};
  for(const [path,status] of [['/api/admin/library',401],['/api/admin/assistant',401],['/sitemap.xml',404],['/api/gallery',200]]){
   const check=await fetch(origin+path,{headers,redirect:'manual'});
   if(check.status!==status||!check.headers.get('x-robots-tag')?.includes('noindex'))throw Error('Staging guard failed '+path);
  }
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'TEST V2 · Basic, noindex, blokada panelu i galeria OK · '+process.env.GITHUB_SHA+'\n');
  process.exit(0)
 }
}
throw Error('Preview smoke test failed')
