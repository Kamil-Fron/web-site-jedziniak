import {galleryDesign} from './gallery-design.mjs';
import {contactPage} from './contact-design.mjs';
import {readHero,editHero,heroImage} from './hero-settings.mjs';
import {materialPage,materialEditor} from './material-design.mjs';
import {offerPage} from './offer-design.mjs';
import {designPage,withNavigation} from './design.mjs';
import {publicSite,releasePage} from './release-profile.mjs';
import {retryDelivery,saveWork,fittingVisits,markInquiryOpened,createInquiry,listInquiries,inquiryFile,deleteInquiry,replyMailStatus,sendInquiryReply,notificationMailStatus} from './inquiries-v2.mjs';
import {facebookStatus,publishFacebook} from './facebook-publish.mjs';
import {warsawDay,readSettings,writeSettings,publicSettings} from './site-settings.mjs';
import {galleryPhoto,uploadGroup,saveProject,activeProject,setProjectArchive,setProjectVisibility} from './projects.mjs';
import {trashTarget,inspectTrash,purgeTrash,newPhotoArchiveToken,readTrashRetention,saveTrashRetention,runTrashRetention,trashAutomationReady,trashCron} from './gallery-trash.mjs';
const cats = ['kuchnia','salon','sypialnia','lazienka','inne'];
const enc = new TextEncoder();
const eq = (a,b) => {if(typeof a!=='string'||typeof b!=='string') return false; const A=enc.encode(a),B=enc.encode(b);let x=A.length^B.length;for(let i=0;i<Math.max(A.length,B.length);i++)x|=(A[i]||0)^(B[i]||0);return x===0};
const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}});
const fail=(error,status)=>json({error},status);
const textField=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():'';
const all=async(q)=>(await q.all()).results;
const now=()=>Math.floor(Date.now()/1000);
const trimId = s => /^\d{1,12}$/.test(s)?Number(s):null;
const idFrom=(req)=>req.headers.get('Cookie')?.match(/(?:^|;\s*)viki_session=([a-f0-9]{64})(?:;|$)/)?.[1];
const rand=()=>[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');
const cfgCookie=(id,age,local)=>'viki_session='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(local?'':'; Secure');
const mapPhoto=x=>({id:x.id,filename:x.filename,category:x.category,alt:x.alt,src:'/images/'+x.filename});
const mapReview=x=>({id:x.id,author:x.author,quote:x.quote,rating:x.rating,published:!!x.published,order:x.sort_order,source:x.source||'',original:x.original||'',day:x.review_day||'',projectSlug:x.project_slug||'',featured:!!x.featured});
const labels={kuchnia:'Kuchnia',salon:'Salon',sypialnia:'Sypialnia',lazienka:'Łazienka',inne:'Inna realizacja'};
async function cap(env,req,k,max,seconds) {
  const t=now(), period=Math.floor(t/seconds);
  const ip=req.headers.get('CF-Connecting-IP') || 'local';
  const src=enc.encode((env.RATE_SECRET || env.ADMIN_PASSWORD)+':'+ip);
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',src))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const key=k+':'+period+':'+hash;
  await env.DB.prepare('DELETE FROM limits WHERE expires < ?').bind(t).run();
  const r=await env.DB.prepare('INSERT INTO limits(id,n,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=n+1 RETURNING n').bind(key,(period+1)*seconds).first();
  return Number(r?.n)<=max;
}
async function body(req,limit=16384) {
 const read=req.body?.getReader();
 if(!read) return {};
 const chunks=[];let n=0;
 try{while(true){const {done,value}=await read.read();if(done)break;n+=value.length;if(n>limit){await read.cancel();throw new Error('size')};chunks.push(value)}}
 finally{read.releaseLock()}
 const bytes=new Uint8Array(n);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length}
 const t=new TextDecoder().decode(bytes);
 return req.headers.get('Content-Type')?.startsWith('application/json') ? JSON.parse(t) : Object.fromEntries(new URLSearchParams(t));
}
function isAvif(a){
 const b=new Uint8Array(a);
 if(b.length<16||b[4]!==102||b[5]!==116||b[6]!==121||b[7]!==112)return false;
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const boxSize=dv.getUint32(0),limit=Math.min(boxSize>=16?boxSize:b.length,b.length,512);
 const brandAt=off=>String.fromCharCode(b[off],b[off+1],b[off+2],b[off+3]);
 const brands=[brandAt(8)];
 for(let off=16;off+4<=limit;off+=4)brands.push(brandAt(off));
 return brands.includes('avif')||brands.includes('avis');
}
function imageType(a){
 const b=new Uint8Array(a);
 if(b.length>15 && b[0]===255&&b[1]===216&&b[2]===255)return ['image/jpeg','jpg'];
 if(b.length>30 && [137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x))return ['image/png','png'];
 if(b.length>16 && String.fromCharCode(...b.slice(0,4))==='RIFF' && String.fromCharCode(...b.slice(8,12))==='WEBP')return ['image/webp','webp'];
 return null;
}
function storage(env){
  if(env.MEDIA)return env.MEDIA;
  const db=env.DB;
  return {
    put:async(k,b)=>db.prepare('INSERT INTO photo_bytes(filename,data) VALUES(?,?)').bind(k,b).run(),
    get:async k=>{
      const r=await db.prepare('SELECT data FROM photo_bytes WHERE filename=?').bind(k).first();
      return r?.data?new Uint8Array(r.data):null;
    },
    delete:async k=>db.prepare('DELETE FROM photo_bytes WHERE filename=?').bind(k).run()
  };
}
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
async function receipt(db,key,hash){
 const row=await db.prepare('SELECT fingerprint,filenames FROM upload_receipts WHERE operation=?').bind(key).first();
 if(!row)return null;
 if(hash&&row.fingerprint!==hash)return fail('Zmieniono zawartość partii. Sprawdź galerię.',409);
 const files=await all(db.prepare('SELECT p.* FROM photos p JOIN json_each(?) j ON j.value=p.filename ORDER BY j.key').bind(row.filenames));
 return json(files.map(mapPhoto));
}
import {aiState,generate} from './assistant.mjs';
import {portfolio} from './portfolio.mjs';
import {readDemo,writeDemo,visiblePhoto,visibleLead,demoSlugPrefix} from './demo-visibility.mjs';
async function handle(req,env){
 const u=new URL(req.url),p=u.pathname,m=req.method;
 const local=env.LOCAL_DEV==='true' && ['localhost','127.0.0.1'].includes(u.hostname);
 const publicPreview=env.STAGE_MODE==='test' && env.VIKI_PUBLIC_PREVIEW==='true';
 if(!local && env.STAGE_MODE!=='production' && !publicPreview){
   if(!env.PREVIEW_PASSWORD || !env.ADMIN_PASSWORD || !env.RATE_SECRET)return new Response('Podgląd nie jest jeszcze gotowy.',{status:503});
   let provided='';try{const a=req.headers.get('Authorization')||''; if(a.startsWith('Basic '))provided=atob(a.slice(6));}catch{}
   if(!eq(provided,'podglad:'+env.PREVIEW_PASSWORD))return new Response('Wersja testowa VikiMeble',{status:401,headers:{'WWW-Authenticate':'Basic realm="VikiMeble test", charset="UTF-8"'}});
 }
 if(!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length<16 || !env.RATE_SECRET)return fail('Brak konfiguracji.',503);
 if(!['GET','HEAD'].includes(m) && req.headers.get('Origin')!==u.origin)return fail('Niedozwolone źródło.',403);
 const db=env.DB;
 const sessionId=idFrom(req);
 const isAdmin=async()=>!!sessionId&&!!await db.prepare('SELECT id FROM sessions WHERE id=? AND expires>?').bind(sessionId,now()).first();
 const deny=()=>fail('Zaloguj się do panelu.',401);
 let demoState;
 const production=env.STAGE_MODE==='production';
 const demo=()=>demoState??=(env.STAGE_MODE==='test'?readDemo(db):Promise.resolve({projects:!production,inquiries:!production}));
 const photoFilter=async(alias='')=>(await demo()).projects?'':' AND '+visiblePhoto(alias);
 const leadFilter=async()=>(await demo()).inquiries?'':' AND '+visibleLead();

 if(['GET','HEAD'].includes(m)&&(p.startsWith('/realizacje/')||p==='/sitemap.xml'||p==='/robots.txt')){
  if(p.startsWith('/realizacje/'+demoSlugPrefix)&&!(await demo()).projects)return new Response(m==='HEAD'?null:'Nie znaleziono realizacji.',{status:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
  const result=await portfolio(env,u,m==='HEAD');
  return (env.STAGE_MODE==='test'||production)&&p.startsWith('/realizacje/')?withNavigation(result):result;
 }
 if(p==='/api/admin/demo-visibility'){
   if(!await isAdmin())return deny();
   if(m==='GET')return json(env.STAGE_MODE==='test'?await demo():{available:false});
   if(env.STAGE_MODE!=='test')return fail('Niedostępne w tym środowisku.',404);
   if(m!=='PUT')return fail('Niedozwolona metoda.',405);
   let data;try{data=await body(req,512)}catch{return fail('Sprawdź ustawienia DEMO.',400)}
   const saved=await writeDemo(db,data);
   return saved===null?fail('Sprawdź ustawienia DEMO.',400):saved===false?fail('Widoczność zmieniono w innym oknie. Wczytaj ustawienia ponownie.',409):json(saved);
  }
 if(env.STAGE_MODE==='test'||production){
  if(p==='/api/admin/materials'){
   if(!await isAdmin())return deny();
   if(m==='GET')return json(await materialEditor(db,undefined,production));
   if(m!=='PUT')return fail('Niedozwolona metoda.',405);
   let data;try{data=await body(req,6000)}catch{return fail('Sprawdź dane punktów.',400)}
   const out=await materialEditor(db,data||{},production);
   return out.error?fail(out.error,409):json(out);
  }
  if(p==='/api/admin/hero'){
   if(!await isAdmin())return deny();
   if(!['GET','POST','PUT'].includes(m))return fail('Niedozwolona metoda.',405);
   if(m!=='GET'&&!await cap(env,req,'hero',60,900))return fail('Odczekaj chwilę przed kolejną zmianą.',429);
   return editHero(req,db,imageType,production);
  }
  if(m==='GET'||m==='HEAD'){
   if(p.startsWith('/hero-image/'))return heroImage(db,p.slice(12),u.searchParams.get('small')==='1'?'.small':u.searchParams.get('mobile')==='1'?'.mobile':'',m==='HEAD');
   if(p==='/'||p==='/index.html'){
    return contactPage({...env,hideDemoProjects:!(await demo()).projects},req,'/');
   }
   if(p==='/galeria.html')return galleryDesign(env,req,p);
   if(/^\/(kuchnia|sypialnia|salon|lazienka|inne|wizytowka)\.html$/.test(p)){
    return withNavigation(await env.ASSETS.fetch(new Request(new URL(p,u),{method:m})));
   }
  }
 }
 if(p==='/api/login' && m==='POST'){
   if(!await cap(env,req,'login',8,900))return fail('Spróbuj później.',429);
   let b;try{b=await body(req,3000)}catch{return fail('Nieprawidłowe dane.',400)}
   const a=eq(b.username,'admin'), h=eq(b.password,env.ADMIN_PASSWORD);
   if(!a || !h)return deny();
   const id=rand(),ttl=21600;
   await db.prepare('DELETE FROM sessions WHERE expires<?').bind(now()).run();
   await db.prepare('INSERT INTO sessions(id,expires) VALUES(?,?)').bind(id,now()+ttl).run();
   return json({ok:true,redirect:'/admin/dashboard.html'},200,{'Set-Cookie':cfgCookie(id,ttl,local)});
 }
 if(p==='/api/logout' && m==='POST'){
   if(sessionId)await db.prepare('DELETE FROM sessions WHERE id=?').bind(sessionId).run();
   return json({ok:true},200,{'Set-Cookie':cfgCookie('',0,local)});
 }
 if((p==='/login'||p==='/admin/login.html') && m==='GET'){
   return env.ASSETS.fetch(new Request(new URL('/admin/login.html',u),req));
 }
 if((p==='/admin'||p.startsWith('/admin/')) && !await isAdmin())return new Response(null,{status:303,headers:{Location:'/login'}});
 if(p==='/api/session/keep-alive' && m==='GET')return await isAdmin()?json({ok:true,user:'admin'}):deny();
 if(p==='/api/site-settings'&&m==='GET'){
  const [settings,workshopPhoto]=await Promise.all([readSettings(db),db.prepare('SELECT version,alt FROM workshop_photo WHERE id=1').first()]);
  const covers=await all(db.prepare("SELECT c.slot,f.filename,f.alt,f.title,f.slug FROM page_covers c JOIN public_photos f ON f.id=c.photo WHERE f.project IS NOT NULL"+await photoFilter('f.')));
  const homeProjects=u.searchParams.get('view')==='home'?await all(db.prepare(`
   SELECT f.filename,f.alt,f.slug,f.title,f.category,json_extract(f.details,'$.summary') AS summary,
          (SELECT count(*) FROM public_photos shot WHERE shot.project=f.project) AS photoCount
   FROM public_photos f
   WHERE f.project IS NOT NULL AND f.position=0 AND json_extract(f.details,'$.featuredHome')=1
     AND lower(f.alt) NOT LIKE 'zdjęcie przykładowe:%'${await photoFilter('f.')}
   ORDER BY f.id DESC LIMIT 3`)):[];
  return json({...publicSettings(settings.settings),workshopPhoto:workshopPhoto||null,covers:Object.fromEntries(covers.map(r=>[r.slot,{src:'/images/'+r.filename,alt:r.alt,title:r.title,slug:r.slug}])),homeProjects:homeProjects.map(({filename,...p})=>({...p,src:'/images/'+filename+'?size=small'}))});
 }
 if(p==='/api/workshop-photo'&&m==='GET'){
  const row=await db.prepare('SELECT mime,data FROM workshop_photo WHERE id=1').first();
  if(!row||!['image/jpeg','image/webp','image/png'].includes(row.mime))return fail('Nie dodano zdjęcia.',404);
  return new Response(new Uint8Array(row.data),{headers:{'Content-Type':row.mime,'Cache-Control':'no-store'}});
 }
 if(p==='/api/admin/cover'&&m==='PUT'){
  if(!await isAdmin())return deny();
  let b;try{b=await body(req,512)}catch{return fail('Sprawdź okładkę.',400)}
  if(!['home','contact',...cats].includes(b?.slot))return fail('Sprawdź kategorię.',400);
  if(b.id===null){await db.prepare('DELETE FROM page_covers WHERE slot=?').bind(b.slot).run();return json({ok:true})}
  if(!Number.isSafeInteger(b.id))return fail('Sprawdź zdjęcie.',400);
  const row=await db.prepare("INSERT OR REPLACE INTO page_covers SELECT ?,id FROM public_photos WHERE id=? AND project IS NOT NULL AND (? IN ('home','contact') OR category=?) RETURNING photo").bind(b.slot,b.id,b.slot,b.slot).first();
  return row?json({ok:true}):fail('Wybierz zdjęcie opublikowanej realizacji.',409);
 }
 if(p==='/api/admin/workshop-photo'){
  if(!await isAdmin())return deny();
  if(m==='GET')return json({photo:(await db.prepare('SELECT version,alt FROM workshop_photo WHERE id=1').first())||null});
  if(m==='DELETE'){await db.prepare('DELETE FROM workshop_photo WHERE id=1').run();return json({ok:true});}
  if(m==='POST'){
   const n=Number(req.headers.get('Content-Length'));if(!n||n>770000||!req.headers.get('Content-Type')?.startsWith('multipart/form-data;'))return fail('Wybierz jedno zdjęcie.',413);
   let f;try{f=await req.formData()}catch{return fail('Nieprawidłowy plik.',400)}
   const file=f.get('photo'),alt=textField(f.get('alt'),150);
   if(!file?.arrayBuffer||file.size<24||file.size>750000||!alt)return fail('Wybierz zdjęcie i opisz je krótko.',400);
   const b=await file.arrayBuffer(),type=imageType(b);if(!type||file.type!==type[0])return fail('Wybierz zdjęcie JPG, PNG lub WebP.',400);
   const version=crypto.randomUUID();await db.prepare('INSERT INTO workshop_photo(id,version,alt,mime,data) VALUES(1,?,?,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,alt=excluded.alt,mime=excluded.mime,data=excluded.data').bind(version,alt,type[0],b).run();
   return json({photo:{version,alt}},201);
  }
  return fail('Niedozwolona metoda.',405);
 }
 if(p==='/api/admin/settings'){
  if(!await isAdmin())return deny();
  if(m==='GET')return json(await readSettings(db));
  if(m==='PUT'){
   let b;try{b=await body(req,12000)}catch{return fail('Nieprawidłowe dane ustawień.',400)}
   const out=await writeSettings(db,b);return out.error?fail(out.error,out.status):json(out);
  }
  return fail('Niedozwolona metoda.',405);
 }
 if(p==='/api/activity'&&m==='POST'){
  if(await isAdmin()||req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1')return json({ok:true});
  if(!await cap(env,req,'activity',90,900))return fail('Limit zdarzeń.',429);
  let b;try{b=await body(req,400)}catch{return fail('Dane zdarzenia.',400)}
  if(!['Galeria','Zdjęcie','Zapisanie','Udostępnienie','Telefon','Formularz'].includes(b?.event))return fail('Brak zdarzenia.',400);
  const photo=Number.isSafeInteger(b.photo)?await db.prepare('SELECT category,project FROM public_photos WHERE id=?').bind(b.photo).first():null;
  if(b.photo&&!photo)return fail('Brak zdjęcia.',400);
  await db.prepare('INSERT INTO studio_daily VALUES(?,?,?,?,1) ON CONFLICT(day,event,category,project) DO UPDATE SET total=total+1').bind(warsawDay(),b.event,photo?.category||'',photo?.project||'').run();
  return json({ok:true});
 }
 if(p==='/api/admin/studio'&&m==='GET'){
  if(!await isAdmin())return deny();
  const days=Number(u.searchParams.get('days')||30);
  if(![7,30,90].includes(days))return fail('Nieprawidłowy okres.',400);
  const today=warsawDay();
  const shift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
  const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&shift(d,0)===d;
  const since=u.searchParams.get('from')??shift(today,1-days),until=u.searchParams.get('to')??today;
  if(!valid(since)||!valid(until)||since<'2000-01-01'||since>until||until>today||Date.parse(until)-Date.parse(since)>365*86400000)return fail('Podaj okres do 366 dni, najpóźniej do dziś.',400);
  const previous=shift(since,-1-(Date.parse(until)-Date.parse(since))/86400000);
  const [caseFilter,projectFilter]=await Promise.all([leadFilter(),photoFilter('p.')]);
  const [drafts,history,events,leads,tasks,settings]=await Promise.all([
   all(db.prepare('SELECT * FROM post_drafts ORDER BY updated DESC')),
   all(db.prepare('SELECT batch_key,phase,created_at,permalink FROM facebook_posts ORDER BY created_at DESC LIMIT 100')),
   all(db.prepare('SELECT event,d.category,p.title,d.project,SUM(total) AS n FROM studio_daily d LEFT JOIN projects p ON d.project=p.id WHERE day BETWEEN ? AND ?'+projectFilter+' GROUP BY event,d.category,d.project').bind(since,until)),
   all(db.prepare("SELECT i.created_at,w.history,coalesce(ci.source,'Formularz') source,json_extract(ci.meta,'$.order') amount,json_extract(ci.meta,'$.calls[0].at') contacted FROM lead_v2 i LEFT JOIN lead_work w ON i.id=w.lead_id LEFT JOIN case_info ci ON ci.lead_id=i.id WHERE (i.created_at>=? OR w.history IS NOT NULL)"+caseFilter).bind(Date.parse(previous)-86400000)),
   all(db.prepare("SELECT i.id,i.name,i.category,i.town AS place,COALESCE(w.status,'Nowe') AS status,w.reminder,json_extract(w.meeting,'$.reminderTime') AS reminderTime,json_extract(w.meeting,'$.reminderNote') AS reminderNote,json_extract(w.meeting,'$.installs') AS installJson,json_extract(w.meeting,'$.install.date') AS installDay,json_extract(w.meeting,'$.install.time') AS installTime,json_extract(w.meeting,'$.install.minutes') AS installMinutes,json_extract(w.meeting,'$.install.address') AS installAddress,json_extract(w.meeting,'$.install.note') AS installNote,json_extract(w.meeting,'$.install.state') AS installState,json_extract(w.meeting,'$.date') AS day,json_extract(w.meeting,'$.time') AS time,json_extract(w.meeting,'$.duration') AS duration,json_extract(w.meeting,'$.town') AS town,json_extract(w.meeting,'$.address') AS meeting_address,json_extract(w.meeting,'$.description') AS meeting_description,json_extract(w.meeting,'$.buffer') AS buffer,json_extract(w.meeting,'$.state') AS state,json_extract(ci.meta,'$.review') AS review,json_array_length(ci.meta,'$.calls') AS calls,i.notify_status FROM lead_v2 i LEFT JOIN case_info ci ON ci.lead_id=i.id LEFT JOIN lead_work w ON w.lead_id=i.id WHERE COALESCE(w.archived,0)=0"+caseFilter)),
   readSettings(db)
  ]);
  const stats=()=>({sources:{},transitions:{},inquiries:0,orders:0,cents:0,contacted:0,minutes:0});
  const current=stats(),prior=stats();
  const period=t=>{const d=warsawDay(t);return d<previous||d>until?null:d<since?prior:current};
  for(const row of leads){
   const bucket=period(row.created_at);
   if(bucket){
    bucket.inquiries++;bucket.sources[row.source]=(bucket.sources[row.source]||0)+1;
    if(row.amount){bucket.orders++;bucket.cents+=Math.round(Number(row.amount.replace(',','.'))*100)}
    if(row.contacted>=row.created_at&&row.contacted){bucket.contacted++;bucket.minutes+=(row.contacted-row.created_at)/60000}
   }
   for(const change of JSON.parse(row.history||'[]')){
    const group=period(change.time);
    if(group&&change.status)group.transitions[change.status]=(group.transitions[change.status]||0)+1;
   }
  }
  const {transitions,inquiries}=current;
  const portfolioStatus=await db.prepare("SELECT count(*) FILTER(WHERE published=0) AS hidden,count(*) FILTER(WHERE published=1 AND (json_extract(details,'$.seoTitle') IS NULL OR json_extract(details,'$.seoDescription') IS NULL)) AS incomplete FROM projects WHERE "+activeProject+await photoFilter()).first();
  return json({since,until,previous,current,prior,portfolioStatus,drafts,history,events,transitions,inquiries,mail:{notifications:notificationMailStatus(env,settings.settings),replies:replyMailStatus(env,settings.settings)},tasks:tasks.map(({installJson,...t})=>({...t,installs:fittingVisits({installs:installJson?JSON.parse(installJson):null,install:{date:t.installDay,time:t.installTime,minutes:t.installMinutes,address:t.installAddress,note:t.installNote,state:t.installState}})})),today,availability:publicSettings(settings.settings).availability,expired:!!settings.settings.availability&&!!settings.settings.untilMonth&&settings.settings.untilMonth<today.slice(0,7)});
 }
 if(p==='/api/admin/drafts'&&m==='POST'){
  if(!await isAdmin())return deny();
  let b;try{b=await body(req,8000)}catch{return fail('Sprawdź szkic.',400)}
  if(typeof b?.message!=='string'||!b.message.trim()||b.message.length>1200||!Array.isArray(b.ids)||b.ids.length>6||b.ids.some(x=>!Number.isSafeInteger(x)))return fail('Dodaj treść i maksymalnie 6 zdjęć.',400);
  const ids=JSON.stringify(b.ids);
  const n=await db.prepare('SELECT COUNT(*) AS n FROM public_photos WHERE id IN (SELECT value FROM json_each(?))').bind(ids).first();
  if(n.n!==b.ids.length)return fail('Sprawdź widoczność wybranych zdjęć.',409);
  const id=crypto.randomUUID();
  await db.prepare('INSERT INTO post_drafts VALUES(?,?,?,?)').bind(id,b.message.trim(),ids,Date.now()).run();
  return json({id},201);
 }
 if(p==='/api/admin/facebook/publish'){
  if(!await isAdmin())return deny();
  if(!['GET','POST'].includes(m))return fail('Niedozwolona metoda.',405);
  const settings=(await readSettings(db)).settings;
  let out;
  if(m==='GET')out=await facebookStatus(env,settings);
  else{
   let b;try{b=await body(req,6500)}catch{return fail('Nieprawidlowe dane posta.',400);}
   if(Array.isArray(b?.photoIds)&&b.photoIds.length<=6){
    const hidden=await db.prepare('SELECT 1 FROM gallery_index WHERE (published=0 OR archived_at IS NOT NULL) AND id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(b.photoIds)).first();
    if(hidden)return fail('Nie można opublikować zdjęć szkicu.',409);
   }
   out=await publishFacebook(env,settings,b,filename=>storage(env).get(filename));
  }
  return out.error?fail(out.error,out.status):json(out);
 }
 if(p==='/api/v2/inquiry'&&m==='POST'){
  if(!await cap(env,req,'inquiry-v2',6,900))return fail('Zbyt wiele prób. Spróbuj później.',429);
  const bytes=Number(req.headers.get('Content-Length'));
  if(!Number.isFinite(bytes)||bytes<1||bytes>1500000||!req.headers.get('Content-Type')?.startsWith('multipart/form-data;'))return fail('Formularz przekracza dozwolony rozmiar.',413);
  let form;try{form=await req.formData()}catch{return fail('Nieprawidłowy formularz.',400);}
  const settings=(await readSettings(db)).settings;
  const out=await createInquiry(db,env,form,settings.notificationEmail,!(await demo()).projects);
  return out.error?fail(out.error,out.status):json(out,201);
 }
 if(p==='/api/admin/retry-delivery'&&m==='POST'){
  if(!await isAdmin())return deny();
  if(!await cap(env,req,'retry-mail',10,900))return fail('Limit ponowień.',429);
  let b;try{b=await body(req,512)}catch{return fail('Sprawdź dane.',400)}
  const out=await retryDelivery(db,env,(await readSettings(db)).settings.notificationEmail,b?.id);
  return out.error?fail(out.error,out.status):json(out);
 }
 if(p.startsWith('/api/admin/inquiries-v2')){
  if(!await isAdmin())return deny();
  if(p==='/api/admin/inquiries-v2/opened'&&m==='POST'){
   let data;try{data=await body(req,512)}catch{return fail('Nieprawidłowe dane.',400)}
   const out=await markInquiryOpened(db,data?.id);return out.error?fail(out.error,out.status):json(out);
  }
  if(p==='/api/admin/inquiries-v2/reply-status'&&m==='GET'){
   return json(replyMailStatus(env,(await readSettings(db)).settings));
  }
  if(p==='/api/admin/inquiries-v2/reply'&&m==='POST'){
   if(!await cap(env,req,'reply-mail',20,900))return json({error:'Zbyt wiele prób wysyłki. Spróbuj później.',outcome:'rejected'},429);
   let data;try{data=await body(req,16384)}catch{return json({error:'Nieprawidłowe dane wiadomości.',outcome:'rejected'},400)}
   const out=await sendInquiryReply(db,env,(await readSettings(db)).settings,data);
   return out.error?json({
    error:out.error,outcome:out.outcome||'rejected',
    ...(out.historySaved!==undefined?{historySaved:out.historySaved}:{}),
    ...(out.requestId?{requestId:out.requestId}:{}),
    ...(out.firstAt?{firstAt:out.firstAt}:{}),
    ...(out.expiresAt?{expiresAt:out.expiresAt}:{}),
    ...(out.inProgress?{inProgress:true}:{}),
    ...(out.blocked?{blocked:true}:{}),
    ...(out.expired?{expired:true}:{}),
    ...(out.retryWithOriginalKey?{retryWithOriginalKey:true}:{})
   },out.status):json(out);
  }
  if(p==='/api/admin/inquiries-v2'&&m==='PUT'){
   let data;try{data=await body(req,196608)}catch{return fail('Nieprawidłowe dane.',400)}
   const out=await saveWork(db,data);return out.error?fail(out.error,out.status):json(out);
  }
  if(p==='/api/admin/inquiries-v2'&&m==='GET')return json(await listInquiries(db,Object.fromEntries(u.searchParams),!(await demo()).inquiries));
  const parts=p.split('/');
  if(parts.length===6&&m==='GET'){
   if(!(await demo()).inquiries&&!await db.prepare('SELECT 1 FROM lead_v2 i WHERE id=? AND '+visibleLead()).bind(parts[4]).first())return fail('Nie znaleziono pliku.',404);
   return (await inquiryFile(db,parts[4],parts[5]))||fail('Nie znaleziono pliku.',404);
  }
  if(parts.length===5&&m==='DELETE')return (await deleteInquiry(db,parts[4]))?json({ok:true}):fail('Nie znaleziono zgłoszenia.',404);
  return fail('Nie znaleziono.',404);
 }
 if(p==='/api/admin/assistant'){
  if(!await isAdmin())return deny();
  if(m==='GET')return json(await aiState(env));
  if(m!=='POST')return fail('Niedozwolona metoda.',405);
  let b;try{b=await body(req,1200)}catch{return fail('Nieprawidłowe dane.',400)}
  return json(await generate(env,b));
 }
 if(p==='/api/admin/manual'&&m==='POST'){
  if(!await isAdmin())return deny();
  let b;try{b=await body(req,6000)}catch{return fail('Nieprawidłowy wpis.',400)}
  const name=textField(b?.name,90),phone=textField(b?.phone,30),town=textField(b?.town,100),message=textField(b?.message,1500);
  if(!name||!message||!/^\+?[0-9 ()-]{7,29}$/.test(phone)||phone.replace(/\D/g,'').length<7||!['Polecenie','Telefon','Formularz','Facebook','Google','Instagram','Inne'].includes(b.source)||!/^[-a-f0-9]{36}$/.test(b.id))return fail('Podaj imię, poprawny telefon, źródło i temat.',400);
  const reminder=b.reminder??'',category=b.category??'';
  if(typeof reminder!=='string'||(reminder&&(!/^\d{4}-\d{2}-\d{2}$/.test(reminder)||!Number.isFinite(Date.parse(reminder))||new Date(reminder).toISOString().slice(0,10)!==reminder))||category!==''&&!cats.includes(category))return fail('Sprawdź datę kontaktu i rodzaj zabudowy.',400);
  const known=await db.prepare("SELECT i.id,i.name,COALESCE(c.customer,i.id) customer FROM lead_context l JOIN lead_v2 i ON l.lead_id=i.id LEFT JOIN case_info c ON c.lead_id=i.id WHERE substr(replace(replace(replace(replace(l.phone,' ',''),'-',''),'(',''),')',''),-9)=? ORDER BY i.created_at DESC LIMIT 10").bind(phone.replace(/\D/g,'').slice(-9)).all();
  if(known.results.some(x=>x.id===b.id))return json({id:b.id});
  if(known.results.length&&!b.customer)return json({matches:known.results});
  if(b.customer&&b.customer!=='new'&&!known.results.some(x=>x.customer===b.customer))return fail('Sprawdź powiązanie klienta.',409);
  const customer=b.customer&&b.customer!=='new'?b.customer:b.id;
  const time=Date.now();
  await db.batch([
   db.prepare("INSERT INTO lead_v2 VALUES(?,?,?,'',?,?,?,'manual')").bind(b.id,time,name,town,category,message),
   db.prepare("INSERT INTO lead_work(lead_id,revision,status,notes,reminder,meeting,archived,history) VALUES(?,1,'W trakcie rozmowy','',?,'{}',0,?)").bind(b.id,reminder,JSON.stringify([{status:'W trakcie rozmowy',time}])),
   db.prepare("INSERT INTO lead_context VALUES(?,?,'phone','','[]')").bind(b.id,phone),
   db.prepare("INSERT INTO case_info(lead_id,customer,source) VALUES(?,?,?)").bind(b.id,customer,b.source)
  ]);
  return json({id:b.id},201);
 }
 if(p==='/api/admin/gallery-trash-retention'){
   if(!await isAdmin())return deny();
   const ready=trashAutomationReady(env);
   if(m==='GET')return json({policy:await readTrashRetention(db),automationReady:ready});
   if(m==='POST')return json(await runTrashRetention(db,env));
   if(m!=='PUT')return fail('Niedozwolona metoda.',405);
   let data;try{data=await body(req,512)}catch{return fail('Nieprawidłowe dane.',400)}
   const out=await saveTrashRetention(db,data);
   return out.error?fail(out.error,out.status):json({policy:out,automationReady:ready});
 }
 if(p==='/api/admin/gallery-trash'&&m==='POST'){
   if(!await isAdmin())return deny();
   let data;try{data=await body(req,512)}catch{return fail('Nieprawidłowe dane.',400)}
   const target=trashTarget(data);
   if(!target||!['inspect','purge'].includes(data.action)||data.action==='purge'&&data.confirm!==true)return fail('Wskaż pozycję z kosza i potwierdź nieodwracalne usunięcie.',400);
   const result=await (data.action==='inspect'?inspectTrash:purgeTrash)(db,env,target);
   return result.error?fail(result.error,result.status):json(result);
 }
 if((p==='/api/admin/projects/archive'||p==='/api/admin/projects/visibility')&&m==='PUT'){
   if(!await isAdmin())return deny();
   let data;try{data=await body(req,512)}catch{return fail('Nieprawidłowe dane.',400)}
   const out=await (p.endsWith('/archive')?setProjectArchive(db,data):setProjectVisibility(db,data));
   return out.error?fail(out.error,out.status):json(out);
 }
 if(p==='/api/admin/projects'&&m==='POST'){
   if(!await isAdmin())return deny();
   let data;try{data=await body(req,24000)}catch{return fail('Nieprawidłowe dane.',400)}
   const out=await saveProject(db,data,cats);
   return out.error?fail(out.error,out.status):json(out);
 }
 if(p==='/api/admin/library'&&m==='GET'){
  if(!await isAdmin())return deny();
  const ids=u.searchParams.get('ids'),before=trimId(u.searchParams.get('before'))||Number.MAX_SAFE_INTEGER;
  const term=(u.searchParams.get('q')||'').trim().slice(0,80).toLowerCase();
  if(ids&&!/^\d{1,12}(,\d{1,12}){0,5}$/.test(ids))return fail('Sprawdź zdjęcia.',400);
  const fields="SELECT id,filename,category,alt,title FROM public_photos WHERE lower(alt) NOT LIKE 'zdjęcie przykładowe:%'"+await photoFilter()+" AND ";
  const query=ids?db.prepare(fields+'id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids.split(',').map(Number))):
   db.prepare(fields+"id<? AND instr(lower(alt||' '||category||' '||coalesce(title,'')||' '||id),?)>0 ORDER BY id DESC LIMIT 25").bind(before,term);
  const photos=await all(query);
  return json({items:photos.slice(0,24).map(x=>({...mapPhoto(x),title:x.title})),next:photos.length>24?photos[23].id:null});
 }
 if(p==='/api/gallery' && m==='GET'){
   if(u.searchParams.get('mode')==='full'&&!await isAdmin())return deny();
   const c=u.searchParams.get('category');
   if(c&&!cats.includes(c))return fail('Nieznana kategoria.',400);
   const full=u.searchParams.get('mode')==='full';
   const source=full?'gallery_index':'public_photos';
   const q=db.prepare('SELECT * FROM '+source+' WHERE '+(c?'category=?':'1=1')+await photoFilter()+' ORDER BY id DESC');
   return json((await all(c?q.bind(c):q)).map(r=>galleryPhoto(r,full)));
   
 }
 // The archived dashboard used the refresh alias; current TEST V2 uses /api/categories.
 if((p==='/api/categories'||env.STAGE_MODE!=='test'&&p==='/api/refresh-categories') && m==='GET'){
   const data={};for(const r of await all(db.prepare('SELECT id,filename,category,alt FROM public_photos WHERE (position IS NULL OR position=0)'+await photoFilter()+' ORDER BY id DESC'))) {
     const out=data[r.category]??=[]; if(out.length<4)out.push(mapPhoto(r));
   }
   return json(data);
 }
 if(p.startsWith('/images/')){
   const f=p.slice(8);
   if(/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(f)){
    const row=await db.prepare('SELECT mime,published,archived_at,slug FROM gallery_index WHERE filename=?').bind(f).first();
    if(!row||(row.slug?.startsWith(demoSlugPrefix)&&!(await demo()).projects)||(row.archived_at||row.published===0)&&!await isAdmin())return fail('Nie znaleziono zdjęcia.',404);
    if(u.searchParams.get('size')==='small'){
     const small=await db.prepare('SELECT data FROM image_previews WHERE filename=?').bind(f).first();
     if(small)return new Response(m==='HEAD'?null:new Uint8Array(small.data),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store'}});
    }
    const val=await storage(env).get(f,'stream');
    if(!val)return fail('Zdjęcie propaguje się lub nie jest dostępne.',404);
    return new Response(m==='HEAD'?null:val,{headers:{'Content-Type':row.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
   }
 }
 if(p==='/api/admin/receipt'&&m==='GET'){
  if(!await isAdmin())return deny();
  return await receipt(db,u.searchParams.get('id')||'')||json([]);
 }
 if(p==='/api/upload' && m==='POST'){
   if(!await isAdmin())return deny();
   const len=Number(req.headers.get('Content-Length'));
   if(!len || len>4800000)return fail('Prześlij do 4,8 MB w jednej partii.',413);
   let b;try{b=await req.formData()}catch{return fail('Nieprawidłowe pliki.',400)}
   const c=b.get('category'), fs=b.getAll('images'), destination=b.get('destination');
   const inspiration=destination==='inspiration', description=b.get('inspirationDescription')??'';
   if(inspiration&&(typeof description!=='string'||description.trim().length>130))return fail('Opis inspiracji może mieć do 130 znaków.',400);
   const alt=inspiration?'Zdjęcie przykładowe: '+(description.trim()||labels[c]):labels[c];
   if(!cats.includes(c)||!fs.length||fs.length>6)return fail('Wybierz kategorię oraz od 1 do 6 zdjęć.',400);
   const made=[];
   for(const f of fs){
     if(typeof f?.arrayBuffer!=='function'||f.size>750000||!f.size)return fail('Każde zdjęcie może mieć do 750 KB w podglądzie.',400);
     const bytes=await f.arrayBuffer(), type=imageType(bytes);
     if(!type){
      if(isAvif(bytes)&&(!f.type||f.type==='image/avif'))return fail('Zdjęcie AVIF zapisuj przez panel (z automatyczną optymalizacją do JPG).',400);
      return fail('Dozwolone są zdjęcia JPG, PNG i WebP (AVIF konwertowany przez panel).',400);
     }
     if(f.type&&f.type!==type[0])return fail('Typ pliku nie zgadza się z jego zawartością. Dozwolone są zdjęcia JPG, PNG i WebP.',400);
     made.push({hash:await digest(bytes),file:crypto.randomUUID()+'.'+type[1], bytes, mime:type[0]});
   }
   const previews=b.getAll('previews');
   if(previews.length&&previews.length!==made.length)return fail('Sprawdź liczbę miniatur.',400);
   const inserts=[];
   for(const [i,small] of previews.entries()){
    if(!small?.size||small.size>48000||small.type!=='image/webp')return fail('Nieprawidłowa miniatura.',400);
    const bytes=await small.arrayBuffer();
    if(imageType(bytes)?.[0]!=='image/webp')return fail('Błędny format miniatury.',400);
    inserts.push(db.prepare('INSERT INTO image_previews VALUES(?,?)').bind(made[i].file,bytes));
   }
   const key=b.get('operation')??crypto.randomUUID();
   if(typeof key!=='string'||!/^[-a-f0-9]{36}$/.test(key))return fail('Błędny identyfikator zapisu.',400);
   const hashes=made.map(x=>x.hash);
   const fingerprint=await digest(new TextEncoder().encode(JSON.stringify([c,destination,b.get('title'),hashes,...(inspiration?[alt]:[])])));
   const previous=await receipt(db,key,fingerprint);
   if(previous)return previous;
   const duplicate=()=>db.prepare('SELECT 1 FROM image_keys WHERE digest IN (SELECT value FROM json_each(?))').bind(JSON.stringify(hashes)).first();
   const repeat=()=>fail('Identyczne zdjęcie znajduje się już w galerii lub w koszu. Sprawdź poprzednią partię.',409);
   if(new Set(hashes).size!==made.length||await duplicate())return await receipt(db,key,fingerprint)||repeat();
   const archivedTarget=()=>destination&&destination!=='new'&&!inspiration&&typeof destination==='string'&&db.prepare('SELECT 1 FROM projects WHERE id=? AND NOT ('+activeProject+')').bind(destination).first();
   const group=await uploadGroup(db,b,c,made,labels[c]);
   if(!group)return await archivedTarget()?fail('Realizacja jest w koszu. Przywróć ją przed dodaniem zdjęć.',409):fail('Sprawdź kategorię, tytuł i limit 60 zdjęć w realizacji.',400);
   const written=[];
   try {
     for(const x of made){await storage(env).put(x.file,x.bytes);written.push(x.file)}
     const out=await db.batch([...made.map(x=>db.prepare('INSERT INTO photos(filename,category,alt,mime) VALUES(?,?,?,?) RETURNING id,filename,category,alt').bind(x.file,c,alt,x.mime)),...group,...inserts,
       ...made.map(x=>db.prepare('INSERT INTO image_keys VALUES(?,?)').bind(x.file,x.hash)),
       db.prepare('INSERT INTO upload_receipts VALUES(?,?,?,?)').bind(key,fingerprint,JSON.stringify(made.map(x=>x.file)),Date.now())]);
     return json(out.slice(0,made.length).flatMap(x=>x.results).map(mapPhoto),201);
   }catch(e){
     const result=await receipt(db,key,fingerprint);
     // A committed batch may have lost its response. Never remove referenced bytes.
     for(const file of written)if(!await db.prepare('SELECT 1 FROM photos WHERE filename=?').bind(file).first())await storage(env).delete(file);
     if(result)return result;
     if(await duplicate())return repeat();
     if(await archivedTarget())return fail('Realizacja jest w koszu. Przywróć ją przed dodaniem zdjęć.',409);
     throw e;
   }
 }
 if(p==='/api/admin/media'&&m==='PUT'){
  if(!await isAdmin())return deny();
  let b;try{b=await body(req,4000)}catch{return fail('Sprawdź dane.',400)}
  if(!Array.isArray(b?.ids)||!b.ids.length||b.ids.length>60||b.ids.some(x=>!Number.isSafeInteger(x)))return fail('Zaznacz od 1 do 60 zdjęć.',400);
  const ids=JSON.stringify(b.ids);
  const selected='SELECT value FROM json_each(?)';
  let op;
  if(b.action==='restore'){
   const archivedParent=()=>db.prepare('SELECT 1 FROM detached JOIN projects ON projects.id=detached.project WHERE NOT ('+activeProject+') AND detached.photo IN ('+selected+') LIMIT 1').bind(ids).first();
   const restoreProjectFirst=()=>fail('Najpierw przywróć realizację, do której należy zdjęcie.',409);
   if(await archivedParent())return restoreProjectFirst();
   try{
    const out=await db.batch([
     db.prepare('INSERT INTO project_photos SELECT f.filename,d.project,COALESCE((SELECT MAX(position) FROM project_photos WHERE project=d.project),-1)+row_number() OVER (PARTITION BY d.project ORDER BY d.photo) FROM detached d JOIN photos f ON f.id=d.photo WHERE d.photo IN ('+selected+')').bind(ids),
     db.prepare('UPDATE projects SET revision=CASE WHEN '+activeProject+' THEN revision+1 ELSE NULL END WHERE id IN (SELECT project FROM detached WHERE photo IN ('+selected+'))').bind(ids),
     db.prepare('DELETE FROM detached WHERE photo IN ('+selected+')').bind(ids),
     db.prepare('DELETE FROM photo_archive WHERE photo IN ('+selected+') RETURNING photo').bind(ids)
    ]);
    return json({changed:out[3].results.length});
   }catch{return await archivedParent()?restoreProjectFirst():fail('Nie przywrócono zdjęć. Sprawdź limit 60 ujęć w realizacji.',409)}
  }
  if(b.action==='archive')op=db.prepare('INSERT OR IGNORE INTO photo_archive SELECT id,? FROM gallery_index WHERE project IS NULL AND id IN ('+selected+') RETURNING photo').bind(newPhotoArchiveToken(),ids);
  if(b.action==='move'&&cats.includes(b.category))op=db.prepare('UPDATE photos SET category=? WHERE id IN ('+selected+') AND id NOT IN (SELECT photo FROM photo_archive) AND filename NOT IN (SELECT filename FROM project_photos) RETURNING id').bind(b.category,ids);
  if(b.action==='describe'&&b.ids.length===1){
   const alt=textField(b.alt,160);
   if(!alt||/^zdjęcie przykładowe:/i.test(alt))return fail('Podaj opis zdjęcia.',400);
   op=db.prepare("UPDATE photos SET alt=? WHERE id=? AND lower(alt) NOT LIKE 'zdjęcie przykładowe:%' AND filename NOT IN (SELECT filename FROM project_photos JOIN projects ON projects.id=project_photos.project WHERE NOT ("+activeProject+")) RETURNING id").bind(alt,b.ids[0]);
  }
  if(b.action==='describe-inspiration'&&b.ids.length===1){
   const alt=textField(b.alt,130);
   if(!alt)return fail('Podaj krótki opis inspiracji.',400);
   op=db.prepare("UPDATE photos SET alt=? WHERE id=? AND lower(alt) LIKE 'zdjęcie przykładowe:%' AND filename NOT IN (SELECT filename FROM project_photos) RETURNING id").bind('Zdjęcie przykładowe: '+alt,b.ids[0]);
  }
  if(!op)return fail('Sprawdź operację.',400);
  const changed=await all(op);
  return json({changed:changed.length});
 }
 const photoId=trimId(p.split('/').pop());
 if(p.startsWith('/api/gallery/') && photoId && m==='DELETE'){
   if(!await isAdmin())return deny();
   const r=await db.prepare('INSERT OR IGNORE INTO photo_archive SELECT id,? FROM gallery_index WHERE id=? AND project IS NULL RETURNING photo').bind(newPhotoArchiveToken(),photoId).first();
   if(!r&&await db.prepare('SELECT 1 FROM photos WHERE id=?').bind(photoId).first())return fail('Zdjęcie należy do realizacji.',409);
   if(!r)return fail('Brak zdjęcia.',404);

   return json({ok:true});
 }
 if(p==='/api/testimonials'&&m==='GET'){
  // An explicit DEMO/TEST marker stays in the admin panel, never in the public reviews.
  const rows=await all(db.prepare(`SELECT * FROM review_list WHERE published=1
   AND COALESCE(project_slug,'') NOT LIKE 'demo-v2-%'
   AND NOT (upper(trim(COALESCE(author,'')))='DEMO' OR upper(trim(COALESCE(author,''))) GLOB 'DEMO[ :._-]*'
    OR upper(trim(COALESCE(author,'')))='TEST' OR upper(trim(COALESCE(author,''))) GLOB 'TEST[ :._-]*'
    OR upper(trim(COALESCE(source,'')))='DEMO' OR upper(trim(COALESCE(source,''))) GLOB 'DEMO[ :._-]*'
    OR upper(trim(COALESCE(source,'')))='TEST' OR upper(trim(COALESCE(source,''))) GLOB 'TEST[ :._-]*')
   ORDER BY COALESCE(featured,0) DESC,sort_order,id`));
  return json(rows.map(mapReview));
 }
 if(p==='/api/admin/testimonials'||p.startsWith('/api/admin/testimonials/')){
   if(!await isAdmin())return deny();
   if(p==='/api/admin/testimonials'&&m==='GET')return json((await all(db.prepare('SELECT r.*,i.* FROM reviews r LEFT JOIN review_info i ON r.id=i.review_id ORDER BY sort_order,id'))).map(mapReview));
   const id=trimId(p.split('/').pop());
   if(id&&m==='DELETE'){
      const r=await db.prepare('DELETE FROM reviews WHERE id=? RETURNING id').bind(id).first();
      return r?json({ok:true}):fail('Brak opinii.',404);
   }
   if((p==='/api/admin/testimonials'&&m==='POST')||(id&&m==='PUT')){
     let b;try{b=await body(req)}catch{return fail('Nieprawidłowe dane.',400)}
     const author=textField(b.author,100),quote=textField(b.quote,1500),rt=Number(b.rating);
     if(!author||!quote||!Number.isInteger(rt)||rt<1||rt>5)return json({errors:['Uzupełnij autora, treść i ocenę od 1 do 5.']},400);
     const order=b.order!==null&&b.order!==''&&Number.isInteger(Number(b.order))?Math.max(0,Math.min(99999,Number(b.order))):99999;
     const a=[author,quote,rt,b.published===true||b.published==='true'?1:0,order];
     const source=textField(b.source,80),original=textField(b.original,500),day=textField(b.day,10),projectSlug=textField(b.projectSlug,100);
     if(original){
      try{const u=new URL(original);if(u.protocol!=='https:'||u.username||u.password)throw Error()}catch{return fail('Podaj bezpieczny link HTTPS.',400)}
     }
     if(day&&(!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day))return fail('Sprawdź datę.',400);
     if(projectSlug&&!await db.prepare('SELECT 1 FROM projects WHERE slug=?').bind(projectSlug).first())return fail('Brak realizacji.',400);
     const edit=m==='PUT';
     const first=edit?db.prepare('UPDATE reviews SET author=?,quote=?,rating=?,published=?,sort_order=? WHERE id=? RETURNING *').bind(...a,id):db.prepare('INSERT INTO reviews(author,quote,rating,published,sort_order) VALUES(?,?,?,?,?) RETURNING *').bind(...a);
     const meta=db.prepare("INSERT OR REPLACE INTO review_info SELECT id,?,?,?,CASE WHEN ?='' OR EXISTS(SELECT 1 FROM projects WHERE slug=?) THEN ? ELSE NULL END,? FROM reviews WHERE id="+(edit?'?':'last_insert_rowid()')).bind(source,original,day,projectSlug,projectSlug,projectSlug,Number(b.featured===true),...(edit?[id]:[]));
     let result;
     try{[result]=await db.batch([first,meta])}
     catch(err){if(projectSlug&&!await db.prepare('SELECT 1 FROM projects WHERE slug=?').bind(projectSlug).first())return fail('Brak realizacji.',409);throw err}

     const r=result.results[0];
     if(r)Object.assign(r,{source,original,review_day:day,project_slug:projectSlug,featured:b.featured});
     return r?json(mapReview(r),m==='PUT'?200:201):fail('Brak opinii.',404);
   }
 }
 if(p==='/api/contact' && m==='POST'){
   // Legacy endpoint retired after confirming zero frontend consumers; inbox table and /api/admin/inbox history remain intact.
   return fail('Ten formularz został wycofany. Skorzystaj z aktualnego formularza kontaktowego.',410);
 }
 if(p==='/api/admin/inbox' && m==='GET'){
   if(!await isAdmin())return deny();
   return json(await all(db.prepare('SELECT * FROM inbox WHERE id<? ORDER BY id DESC LIMIT 100').bind(trimId(u.searchParams.get('before'))||Number.MAX_SAFE_INTEGER)));
 }
 const inboxId=trimId(p.split('/').pop());
 if(p.startsWith('/api/admin/inbox/')&&inboxId&&m==='DELETE'){
   if(!await isAdmin())return deny();
   await db.prepare('DELETE FROM inbox WHERE id=?').bind(inboxId).run();return json({ok:true});
 }
 if(p.startsWith('/api/'))return fail('Nie znaleziono.',404);
 if(!['GET','HEAD'].includes(m))return fail('Niedozwolona metoda.',405);
 if(p==='/design'||p.startsWith('/design/')){
   if(production&&/^\/design\/[a-z0-9-]+\.(?:css|js|woff2|webp)$/.test(p)&&!p.includes('view-'))return env.ASSETS.fetch(req);
   if(env.STAGE_MODE!=='test')return fail('Nie znaleziono.',404);
   if(/^\/design\/realizacje(?:-0[123])?\/?$/.test(p))return galleryDesign(env,req,p.replace(/\/$/,''));
   if(/^\/design\/kontakt(?:-0[123])?\/?$/.test(p))return contactPage(env,req,p.replace(/\/$/,''));
   if(/^\/design\/materialy(?:-0[123])?\/?$/.test(p))return materialPage(env,req,p.replace(/\/$/,''));
   if(/^\/design\/oferta(?:-0[123])?\/?$/.test(p))return offerPage(env,req,p.replace(/\/$/,''));
   if(/^\/design(?:\/hero-0[123])?\/?$/.test(p))return designPage(env,req,p.replace(/\/$/,''));
 }
 if(p==='/'){
   const home=new URL('/index.html',req.url);
   return env.ASSETS.fetch(new Request(home,req));
 }
 return env.ASSETS.fetch(req);
}
export default {async scheduled(controller,env){
 if(!trashAutomationReady(env)||controller.cron!==trashCron)return;
 try{await runTrashRetention(env.DB,env,{now:controller.scheduledTime,dryRun:false})}
 catch{console.error('Nie udało się przeprowadzić porządkowania kosza.')}
},async fetch(req,env){
 const url=new URL(req.url);
 let r;try{
  r=await handle(req,env);
  if(env.STAGE_MODE==='production')r=await releasePage(r,url,env);
 }catch(e){console.error('Błąd obsługi żądania');r=fail('Nie udało się wykonać operacji.',500)}
 const h=new Headers(r.headers);
 const path=url.pathname;
 const panel=path==='/login'||path==='/admin'||path.startsWith('/admin/');
 if(panel||path.startsWith('/api/admin/')||['/api/login','/api/logout','/api/session/keep-alive'].includes(path)){
  h.set('Cache-Control','private, no-store');
 }
 if(panel&&h.get('Content-Type')?.includes('text/html')){
  h.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 }
 h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','same-origin');h.set('X-Frame-Options','DENY');
 if(!publicSite(env,url)){h.set('X-Robots-Tag','noindex, nofollow');h.set('Cache-Control','private, no-store');}
 if(panel||path.startsWith('/api/'))h.set('X-Robots-Tag','noindex, nofollow');
 return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});
}};

