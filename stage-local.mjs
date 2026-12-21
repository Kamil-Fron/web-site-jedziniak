import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, backup } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import worker from './worker.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
// Never use the normal local database or Cloudflare bindings for the release rehearsal.
const rehearsal=process.argv.includes('--qa-release');
const dir=rehearsal?await fs.mkdtemp(path.join(tmpdir(),'viki-release-')):process.env.VIKI_LOCAL_DATA_DIR||path.join(root,'.local-stage');
const media=path.join(dir,'media');
await fs.mkdir(media,{recursive:true});
const dbPath=path.join(dir,'test.sqlite');
const db=new DatabaseSync(dbPath);
const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(row=>row.name);
if(tables.length&&!['projects','lead_work','post_drafts','review_info','page_covers','lead_delivery','upload_receipts','case_info','image_previews'].every(name=>tables.includes(name))){
 const copy=path.join(dir,'before-studio-'+Date.now()+'-'+randomBytes(4).toString('hex')+'.sqlite');
 await backup(db,copy);
 const check=new DatabaseSync(copy,{readOnly:true});
 const ok=check.prepare('PRAGMA integrity_check').get().integrity_check==='ok';
 check.close();
 if(!ok)throw Error('Nie udało się potwierdzić kopii bazy.');
 console.log('BACKUP OK');
}
db.exec('BEGIN IMMEDIATE');
try{
db.exec(await fs.readFile(path.join(root,'001-init.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'002-site-settings.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'003-facebook-one-test.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'004-facebook-publish.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'005-inquiry-v2.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'006-workshop-and-project.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'007-projects.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'008-leads.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'009-studio.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'010-reviews.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'011-covers.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'012-delivery.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'013-platform.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'014-cases.sql'),'utf8'));
db.exec(await fs.readFile(path.join(root,'015-previews.sql'),'utf8'));
 db.exec('COMMIT');
}catch(error){
 db.exec('ROLLBACK');throw error;
}
const prep=(sql,vals=[])=>({
  bind:(...xs)=>prep(sql,xs),
  run:async()=>db.prepare(sql).run(...vals.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v)),
  all:async()=>({results:db.prepare(sql).all(...vals.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v))}),
  first:async()=>db.prepare(sql).get(...vals)
});
const kvPath=k=>path.join(media,k);
const types={'.woff2':'font/woff2','.webp':'image/webp','.webmanifest':'application/manifest+json','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8'};
const assets=async(req)=>{
  const raw=new URL(req.url).pathname;
  const name=raw==='/'?'/index.html':decodeURIComponent(raw);
  const base=path.join(root,'stage-public'),file=path.resolve(base,'.'+name);
  if(!file.startsWith(base+path.sep))return new Response('Brak strony',{status:404});
  try{const b=await fs.readFile(file);return new Response(req.method==='HEAD'?null:b,{headers:{'Content-Type':types[path.extname(file)]||'application/octet-stream'}})}catch{return new Response('Brak strony',{status:404})}
};
const admin=process.env.VIKI_LOCAL_PASSWORD||randomBytes(18).toString('hex');
const env={
 LOCAL_DEV:'true',STAGE_MODE:rehearsal?'production':'test',ADMIN_PASSWORD:admin,RATE_SECRET:randomBytes(32).toString('hex'),
 ...(process.env.VIKI_PANEL_REPLY_ENABLED?{VIKI_PANEL_REPLY_ENABLED:process.env.VIKI_PANEL_REPLY_ENABLED}:{}),
 ...(process.env.RESEND_API_KEY?{RESEND_API_KEY:process.env.RESEND_API_KEY}:{}),
 ...(process.env.VIKI_INQUIRY_FROM?{VIKI_INQUIRY_FROM:process.env.VIKI_INQUIRY_FROM}:{}),
 ...(process.env.VIKI_TEST_NOTIFICATION_TO?{VIKI_TEST_NOTIFICATION_TO:process.env.VIKI_TEST_NOTIFICATION_TO}:{}),
 ...(process.env.VIKI_REPLY_TO?{VIKI_REPLY_TO:process.env.VIKI_REPLY_TO}:{}),
 ...(process.env.VIKI_ADMIN_URL?{VIKI_ADMIN_URL:process.env.VIKI_ADMIN_URL}:{}),
 ...(process.env.VIKI_RESEND_URL?{VIKI_RESEND_URL:process.env.VIKI_RESEND_URL}:{}),
 ...(process.env.VIKI_REPLY_KEY_WINDOW_MS?{VIKI_REPLY_KEY_WINDOW_MS:process.env.VIKI_REPLY_KEY_WINDOW_MS}:{}),
 ...(process.env.VIKI_REPLY_IN_FLIGHT_MS?{VIKI_REPLY_IN_FLIGHT_MS:process.env.VIKI_REPLY_IN_FLIGHT_MS}:{}),
 DB:{prepare:prep,batch:async stmts=>{db.exec('BEGIN');try {const results=[];for(const s of stmts)results.push(await s.all());db.exec('COMMIT');return results;}catch(e){db.exec('ROLLBACK');throw e}}},
 ASSETS:{fetch:assets}
};
const s=http.createServer(async(req,res)=>{
 try{
 const url='http://127.0.0.1:'+s.address().port+req.url;
 const input=new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Readable.toWeb(req),duplex:'half'})});
 const out=await worker.fetch(input,env);res.writeHead(out.status,Object.fromEntries(out.headers));
 if(out.body)await pipeline(Readable.fromWeb(out.body),res);else res.end();
 }catch{if(!res.headersSent)res.writeHead(500);res.end('Błąd serwera testowego.')}
});
s.listen(Number(process.env.VIKI_PORT)||0,'127.0.0.1',()=>{
 const link='http://127.0.0.1:'+s.address().port;
 if(process.env.VIKI_SHOW_LOCAL_PASSWORD==='1'){
   console.log('Strona testowa: '+link);
   console.log('Panel: '+link+'/login');
   console.log('Login: admin');
   console.log('Lokalne haslo tymczasowe: '+admin);
   console.log('Aby wylaczyc, zamknij to okno.');
 }else console.log('READY '+link);
});


