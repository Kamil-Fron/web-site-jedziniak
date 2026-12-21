import {readFileSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('.',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const target='vikimeble-podglad-v2'
const args=process.argv.slice(2)
const dry=args.length===1&&args[0]==='--dry-run'
if(args.length&&!dry)throw Error('Only --dry-run is supported; the target is always TEST V2.')
const c=JSON.parse(readFileSync(new URL('.v2.json',import.meta.url),'utf8'))
const db=c.d1_databases?.[0]
if(c.name!==target||c.workers_dev!==true||c.preview_urls!==false||c.route||c.routes?.length||
   c.main!=='worker.mjs'||c.assets?.directory!=='./stage-public'||c.assets?.binding!=='ASSETS'||
   c.assets?.html_handling!=='none'||c.assets?.run_worker_first!==true||
   c.env||c.migrations?.length||c.triggers||c.vars?.VIKI_TRASH_CRON_ENABLED||c.vars?.STAGE_MODE!=='test'||c.vars?.FACEBOOK_PUBLISH_ENABLED!=='false'||
   c.d1_databases?.length!==1||db?.binding!=='DB'||db.database_name!==target||
   !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(db.database_id)){
 throw Error('Configuration does not match the TEST V2 Worker and database.')
}
const wrangler=fileURLToPath(new URL('./node_modules/wrangler/bin/wrangler.js',import.meta.url))
if(!dry){
 if(git('branch','--show-current')!=='develop'||git('status','--porcelain'))throw Error('Deploy only from a clean develop branch.')
 const remote=git('remote','get-url','origin')
 if(remote!=='https://github.com/Kamil-Fron/web-site-jedziniak.git')throw Error('Unexpected origin repository.')
 const sha=git('ls-remote','--exit-code','origin','refs/heads/develop').split(/\s+/)[0]
 if(sha!==git('rev-parse','HEAD'))throw Error('Local HEAD does not match GitHub develop.')
 // Read the named D1 resource and compare its ID before replacing the Worker version.
 const info=JSON.parse(execFileSync(process.execPath,[wrangler,'d1','info',target,'--config','.v2.json','--json'],{cwd:root,encoding:'utf8'}))
 if(info.uuid!==db.database_id||info.name!==target)throw Error('Cloudflare D1 does not match the local TEST V2 binding.')
}
const run=spawnSync(process.execPath,[wrangler,'deploy','--keep-vars','--config','.v2.json','--var','VIKI_PUBLIC_PREVIEW:true',...(dry?['--dry-run']:[])],{cwd:root,stdio:'inherit'})
if(run.error)throw run.error
process.exitCode=run.status??1
