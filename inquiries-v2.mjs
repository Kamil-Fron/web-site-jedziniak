import {visibleLead,visiblePhoto} from './demo-visibility.mjs';
const types={
 'image/jpeg':{ext:'jpg',valid:b=>b[0]===255&&b[1]===216&&b[2]===255},
 'image/png':{ext:'png',valid:b=>[137,80,78,71,13,10,26,10].every((v,i)=>v===b[i])},
 'image/webp':{ext:'webp',valid:b=>String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP'}
};
const clean=(x,n,minimum=0)=>typeof x==='string'&&x.trim().length>=minimum&&x.trim().length<=n?x.trim():'';
const e=(error,status=400)=>({error,status});
export const inquirySchema=`
CREATE TABLE IF NOT EXISTS lead_v2(id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, town TEXT NOT NULL, category TEXT NOT NULL, message TEXT NOT NULL, notify_status TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lead_file_v2(id TEXT NOT NULL, lead_id TEXT NOT NULL, sort_order INTEGER NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL, PRIMARY KEY(id,lead_id));
CREATE INDEX IF NOT EXISTS lead_file_lead_v2 ON lead_file_v2(lead_id);
CREATE TABLE IF NOT EXISTS inquiry_detail_v3 (lead_id TEXT PRIMARY KEY, dimensions TEXT NOT NULL);
`;
export async function collect(form){
 if(form.get('website'))return {ignored:true};
 const name=clean(form.get('name'),100,2),email=clean(form.get('email'),200,5),message=clean(form.get('message'),3000,10),town=clean(form.get('town'),100);
 const category=clean(form.get('category'),50), list=['','kuchnia','szafa','salon','lazienka','inne'];
 const phone=clean(form.get('phone'),24),requested=clean(form.get('requested'),80);
 const digits=phone.replace(/[ ()-]/g,''),preferred=form.get('preference');
 if(!phone&&!email)return e('Podaj telefon lub adres e-mail.');
 if(form.get('phone')&&!/^\+?\d{7,15}$/.test(digits))return e('Wpisz poprawny numer telefonu.');
 if(form.get('email')&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))return e('Wpisz poprawny adres e-mail.');
 if(!name||!message||!list.includes(category))return e('Sprawdź dane i treść wiadomości.');
 // Starsze formularze mogą nadal wskazywać kanał; bez wyboru obie dane są zachowywane.
 const preference=phone&&(!email||preferred==='phone')?'phone':'email';
 const files=form.getAll('photos').filter(x=>typeof x==='string'||x.size!==0);
 if(files.length>3)return e('Możesz dodać do 3 zdjęć.');
 const attachments=[];
 for(const file of files){
  if(typeof file==='string'||!types[file.type]||file.size<24||file.size>450000)return e('Dodaj pliki JPG, PNG lub WebP, po maks. 450 KB po zmniejszeniu.');
  const bytes=await file.arrayBuffer();
  if(!types[file.type].valid(new Uint8Array(bytes)))return e('Jeden plik nie jest obsługiwanym zdjęciem.');
  attachments.push({mime:file.type,bytes});
 }
 const rawKind=form.get('kind'),dimensions=clean(form.get('dimensions'),120);
 if(rawKind!==null&&!['project','general'].includes(rawKind))return e('Wybierz rodzaj zapytania.');
 const project=rawKind==='project'||(rawKind===null&&!!(town||category||attachments.length));
 return {phone,preference,requested:project?requested:'',name,email,message,town:project?town:'',category:project?category:'',attachments:project?attachments:[],project,dimensions:project?dimensions:''};
}
function email(x){return typeof x==='string'&&/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(x.trim());}
function resendUrl(env){
 return env.LOCAL_DEV==='true'&&typeof env.VIKI_RESEND_URL==='string'&&/^http:\/\/127\.0\.0\.1:\d+\//.test(env.VIKI_RESEND_URL)?env.VIKI_RESEND_URL:'https://api.resend.com/emails';
}
function validAdminUrl(raw){
 try{const link=new URL(raw);return link.protocol==='https:'&&!link.username&&!link.password&&link.pathname==='/admin/dashboard.html'?link:null}catch{return null}
}
export function notificationMailStatus(env,settings={}){
 const hasKey=!!env.RESEND_API_KEY,fromOk=email(env.VIKI_INQUIRY_FROM),adminOk=!!validAdminUrl(env.VIKI_ADMIN_URL);
 const recipient=typeof settings.notificationEmail==='string'?settings.notificationEmail.trim():'';
 const recipientOk=email(recipient);
 const testMode=env.STAGE_MODE==='test';
 const allowedTest=email(env.VIKI_TEST_NOTIFICATION_TO)?env.VIKI_TEST_NOTIFICATION_TO.trim():'';
 const testMatch=!testMode||(!!allowedTest&&recipient===allowedTest);
 const configured=hasKey&&fromOk&&adminOk&&recipientOk&&testMatch;
 const missing=[
  !hasKey&&'klucz dostawcy poczty (RESEND_API_KEY)',
  !fromOk&&'adres nadawcy (VIKI_INQUIRY_FROM)',
  !adminOk&&'adres panelu (VIKI_ADMIN_URL)',
  !recipientOk&&'prywatny adres powiadomień w Ustawieniach',
  testMode&&!allowedTest&&'dozwolona skrzynka testowa (VIKI_TEST_NOTIFICATION_TO)',
  testMode&&allowedTest&&recipientOk&&recipient!==allowedTest&&'zgodność adresu powiadomień z dozwoloną skrzynką testową'
 ].filter(Boolean);
 return {
  configured,
  testMode,
  missing,
  deliveryNote:'Wskaźnik konfiguracji nie potwierdza doręczenia wiadomości do skrzynki.'
 };
}
const REPLY_KEY_WINDOW_MS=23*3600000;
const REPLY_IN_FLIGHT_MS=15000;
function replyKeyWindowMs(env){
 const custom=env?.LOCAL_DEV==='true'?Number(env?.VIKI_REPLY_KEY_WINDOW_MS):0;
 return Number.isFinite(custom)&&custom>=200?custom:REPLY_KEY_WINDOW_MS;
}
function replyInFlightMs(env){
 const custom=env?.LOCAL_DEV==='true'?Number(env?.VIKI_REPLY_IN_FLIGHT_MS):0;
 return Number.isFinite(custom)&&custom>=200?custom:REPLY_IN_FLIGHT_MS;
}
export function replyMailStatus(env,settings={}){
 const enabled=env.VIKI_PANEL_REPLY_ENABLED==='true';
 const hasKey=!!env.RESEND_API_KEY,fromOk=email(env.VIKI_INQUIRY_FROM);
 const testMode=env.STAGE_MODE!=='production';
 const allowedTest=email(env.VIKI_TEST_NOTIFICATION_TO)?env.VIKI_TEST_NOTIFICATION_TO.trim():'';
 // Reply-To is strictly a dedicated setting (never falls back to private notificationEmail).
 const replyTo=email(env.VIKI_REPLY_TO)?env.VIKI_REPLY_TO.trim():'';
 const ready=enabled&&hasKey&&fromOk&&(!testMode||!!allowedTest);
 const missing=[
  !enabled&&'przełącznik odpowiedzi z panelu (VIKI_PANEL_REPLY_ENABLED=true)',
  !hasKey&&'klucz dostawcy poczty (RESEND_API_KEY)',
  !fromOk&&'adres nadawcy (VIKI_INQUIRY_FROM)',
  testMode&&!allowedTest&&'dozwolona skrzynka testowa (VIKI_TEST_NOTIFICATION_TO)'
 ].filter(Boolean);
 const reason=ready?'':!enabled
  ?'Wysyłka odpowiedzi e-mail z panelu jest wyłączona (wymagany osobny przełącznik VIKI_PANEL_REPLY_ENABLED=true).'
  :testMode&&!allowedTest
   ?'Wysyłka z panelu jest zablokowana w trybie testowym: brak skonfigurowanej dozwolonej skrzynki testowej.'
   :'Wysyłka e-mail z panelu nie jest jeszcze skonfigurowana.';
 return {
  enabled,
  ready,
  testMode,
  forcedRecipient:testMode?allowedTest:'',
  replyTo,
  replyToConfigured:!!replyTo,
  keyWindowMs:replyKeyWindowMs(env),
  missing,
  reason,
  deliveryNote:'Wskaźnik konfiguracji i przyjęcie przez dostawcę nie potwierdzają doręczenia do skrzynki odbiorcy.'
 };
}
export async function notifyInquiry(env,recipient,id,http=(...a)=>globalThis.fetch(...a)){
 const from=env.VIKI_INQUIRY_FROM;
 if(!env.RESEND_API_KEY||!email(from)||!email(recipient)||!env.VIKI_ADMIN_URL)return 'not_configured';
 if(env.STAGE_MODE==='test'&&recipient!==env.VIKI_TEST_NOTIFICATION_TO)return 'not_configured';
 const link=validAdminUrl(env.VIKI_ADMIN_URL);if(!link)return 'not_configured';
 try{
  const result=await http(resendUrl(env),{
   method:'POST',redirect:'manual',signal:AbortSignal.timeout(4500),
   headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'viki-inquiry-'+id},
   body:JSON.stringify({from,to:[recipient],subject:'Nowe zapytanie z formularza VikiMeble',text:'Nowe zgłoszenie czeka w panelu. Zaloguj się, aby zobaczyć treść i ewentualne zdjęcia:\n'+link.href})
  });
  return result.ok?'sent':'failed';
 }catch{return 'failed'}
}
export async function createInquiry(db,env,form,recipient,hideDemo=false){
 const data=await collect(form);if(data.error)return data;if(data.ignored)return {ok:true};
 const id=form.get('requestId')||crypto.randomUUID();
 if(typeof id!=='string'||!idOK(id))return e('Odśwież formularz.');
 if(await db.prepare('SELECT 1 FROM lead_v2 WHERE id=?').bind(id).first())return {ok:true};
 let selection;
 try{selection=JSON.parse(form.get('inspirations')||'[]')}catch{return e('Sprawdź inspiracje.')}
 if(!Array.isArray(selection)||selection.length>30||selection.some(x=>!x||!Number.isSafeInteger(x.id)||typeof x.whole!=='boolean'||typeof x.like!=='string'||x.like.length>150||x.requestNote!==undefined&&(typeof x.requestNote!=='string'||x.requestNote.length>300)))return e('Sprawdź inspiracje.');
 const inspirations=[];
 if(selection.length){
  const available=(await db.prepare('SELECT id,title,alt,project FROM public_photos WHERE id IN (SELECT value FROM json_each(?))'+(hideDemo?' AND '+visiblePhoto():'')).bind(JSON.stringify(selection.map(x=>x.id))).all()).results;
  for(const {id,whole,like,requestNote} of selection){
   const row=available.find(r=>r.id===id);
   if(!row||whole&&!row.project)return e('Jedna z inspiracji jest już niedostępna. Odśwież stronę.');
   inspirations.push({id,whole,note:requestNote?.trim()||'',like,title:row.title||row.alt});
  }
 }
 const photoSelection=JSON.stringify(inspirations.map(x=>x.id));
 const invalidSelection='EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM public_photos WHERE id=j.value'+(hideDemo?' AND '+visiblePhoto():'')+'))';
 const statements=[
  db.prepare("INSERT INTO lead_v2(id,created_at,name,email,town,category,message,notify_status) SELECT ?,?,?,?,?,?,?,'pending' WHERE NOT "+invalidSelection).bind(id,Date.now(),data.name,data.email,data.town,data.category,data.message,photoSelection),
  db.prepare("INSERT INTO lead_delivery VALUES(?,1,?,'pending')").bind(id,Date.now()),
  db.prepare('INSERT INTO lead_context VALUES(?,?,?,?,?)').bind(id,data.phone,data.preference,data.requested,JSON.stringify(inspirations)),
  ...data.attachments.map((file,i)=>db.prepare('INSERT INTO lead_file_v2(id,lead_id,sort_order,mime,data) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),id,i,file.mime,file.bytes))
 ];
 if(data.project)statements.push(db.prepare('INSERT INTO inquiry_detail_v3(lead_id,dimensions) VALUES(?,?)').bind(id,data.dimensions));
 try{await db.batch(statements)}catch(err){
  if(await db.prepare('SELECT 1 FROM lead_v2 WHERE id=?').bind(id).first())return {ok:true};
  if(await db.prepare('SELECT 1 WHERE '+invalidSelection).bind(photoSelection).first())return e('Jedna z inspiracji jest już niedostępna. Odśwież stronę.',409);
  throw err;
 }
 await finishDelivery(db,env,recipient,id,1);
 return {ok:true};
}
export async function listInquiries(db,{lead,before,cursor,customer}={},hideDemo=false){
 let where='',args=[];
 if(lead){if(!idOK(lead))return [];where=' WHERE i.id=?';args=[lead]}
 else if(customer){if(!idOK(customer))return [];where=' WHERE coalesce(ci.customer,i.id)=?';args=[customer]}
 else if(before||cursor){
  if(!idOK(cursor)||!/^\d{1,15}$/.test(before))return [];
  where=' WHERE (i.created_at,i.id)<(?,?)';args=[Number(before),cursor];
 }
 if(hideDemo)where+=(where?' AND ':' WHERE ')+visibleLead();
 const query=db.prepare("SELECT coalesce(ci.customer,i.id) AS customer,coalesce(ci.source,'Formularz') AS source,ci.meta,(SELECT json_group_array(json_object('attempt',attempt,'started',started,'state',state)) FROM lead_delivery d WHERE d.lead_id=i.id) AS delivery_log,c.phone,c.preference,c.requested,c.inspirations,w.status,w.notes,w.history,w.reminder,w.meeting,w.archived,w.revision,i.id, i.created_at, i.name, i.email, i.town, i.category, i.message, i.notify_status, CASE WHEN d.lead_id IS NULL THEN NULL ELSE 'project' END AS kind, d.dimensions, COALESCE((SELECT group_concat(id) FROM lead_file_v2 f WHERE f.lead_id=i.id),'') AS files FROM lead_v2 i LEFT JOIN case_info ci ON i.id=ci.lead_id LEFT JOIN lead_context c ON c.lead_id=i.id LEFT JOIN lead_work w ON w.lead_id=i.id LEFT JOIN inquiry_detail_v3 d ON d.lead_id=i.id "+where+" ORDER BY i.created_at DESC,i.id DESC LIMIT 100");
 const {results}=await (args.length?query.bind(...args):query).all();
 return results.map(r=>({...r,meta:JSON.parse(r.meta||'{}'),delivery_log:JSON.parse(r.delivery_log||'[]'),inspirations:JSON.parse(r.inspirations||'[]'),history:JSON.parse(r.history||'[]'),meeting:JSON.parse(r.meeting||'{}'),files:r.files?r.files.split(','):[]}));
}
const idOK=x=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
export async function inquiryFile(db,lead,file){
 if(!idOK(lead)||!idOK(file))return null;
 const row=await db.prepare('SELECT data,mime FROM lead_file_v2 WHERE lead_id=? AND id=?').bind(lead,file).first();
 if(!row||!types[row.mime])return null;
 return new Response(new Uint8Array(row.data),{headers:{'Content-Type':row.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'attachment; filename="zdjecie.'+types[row.mime].ext+'"'}});
}
export async function deleteInquiry(db,id){
 if(!idOK(id))return false;
 const results=await db.batch([db.prepare('DELETE FROM lead_delivery WHERE lead_id=?').bind(id),db.prepare('DELETE FROM lead_work WHERE lead_id=?').bind(id),db.prepare('DELETE FROM lead_context WHERE lead_id=?').bind(id),db.prepare('DELETE FROM inquiry_detail_v3 WHERE lead_id=?').bind(id),db.prepare('DELETE FROM lead_file_v2 WHERE lead_id=?').bind(id),db.prepare('DELETE FROM lead_v2 WHERE id=? RETURNING id').bind(id)]);
 return results.at(-1).results.length===1;
}


export const statuses=['Nowe','Do kontaktu','W trakcie rozmowy','Umówiony pomiar','Przygotowywana wycena','Wysłana wycena','W realizacji','Zakończone','Zamknięte'];
export async function markInquiryOpened(db,id){
 if(!idOK(id))return e('Brak zgłoszenia.',404);
 const event=JSON.stringify({status:'Do kontaktu',time:Date.now(),reason:'opened'});
 const row=await db.prepare(`INSERT INTO lead_work(lead_id,revision,status,notes,reminder,meeting,archived,history)
  SELECT id,1,'Do kontaktu','','','{}',0,json_array(json(?)) FROM lead_v2 WHERE id=? AND notify_status<>'manual'
  ON CONFLICT(lead_id) DO UPDATE SET revision=lead_work.revision+1,status=excluded.status,
   history=json_insert(lead_work.history,'$[#]',json(?))
  WHERE lead_work.status='Nowe' AND lead_work.archived=0
   AND NOT EXISTS(SELECT 1 FROM json_each(lead_work.history) WHERE json_extract(value,'$.reason')='opened')
  RETURNING status,revision,history`).bind(event,id,event).first();
 return row?{changed:true,...row,history:JSON.parse(row.history)}:{changed:false};
}
export function fittingVisits(meeting){
 if(Array.isArray(meeting?.installs))return meeting.installs;
 return meeting?.install?.date?[{...meeting.install,id:'legacy'}]:[];
}
export async function saveWork(db,b){
 const short=(v,n)=>typeof v==='string'&&v.length<=n;
 const validDay=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!b||!idOK(b.id)||!statuses.includes(b.status)||typeof b.archived!=='boolean'||!short(b.notes,4000)||!short(b.reminder,10)||b.reminder&&!validDay(b.reminder))return e('Sprawdź dane zgłoszenia.');
 const m=b.meeting;
 if(!['','Odwołany','Wykonany'].includes(m?.state??'')||m?.state&&!m.date||!Number.isInteger(m?.buffer??0)||m?.buffer<0||m?.buffer>240)return e('Sprawdź status i dojazd.');
 if(!m||!short(m.date,10)||!short(m.time,5)||!short(m.town,100)||!short(m.address,160)||!short(m.description,500)||!Number.isInteger(m.duration)||m.duration<5||m.duration>720||
 (m.date||m.time)&&(!validDay(m.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time)))return e('Uzupełnij datę i godzinę pomiaru lub wyczyść oba pola.');
 const row=await db.prepare('SELECT w.* FROM lead_v2 i LEFT JOIN lead_work w ON i.id=w.lead_id WHERE i.id=?').bind(b.id).first();
 if(!row)return e('Brak zgłoszenia.',404);
 const conflict=e('Zgłoszenie zmieniło się. Odśwież panel.',409);
 if(b.revision!==(row.revision||0))return conflict;
 const oldMeeting=JSON.parse(row.meeting||'{}');
 const previousVisits=fittingVisits(oldMeeting);
 let visits=m.installs;
 if(visits===undefined){
  visits=previousVisits;
  // Older tabs can edit the original slot, but never overwrite later visits.
  if(m.install!==undefined)visits=m.install===null?previousVisits.slice(1):[{...m.install,id:previousVisits[0]?.id||'legacy'},...previousVisits.slice(1)];
 }
 const reminderTime=b.reminder?(m.reminderTime??(b.reminder===row.reminder?oldMeeting.reminderTime:'')??''):'';
 const rawReminderNote=b.reminder?(m.reminderNote??(b.reminder===row.reminder?oldMeeting.reminderNote:'')??''):'';
 const clock=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
 if(reminderTime!==''&&!clock(reminderTime))return e('Sprawdź godzinę przypomnienia.');
 if(typeof rawReminderNote!=='string'||rawReminderNote.length>240)return e('Opis przypomnienia może mieć maksymalnie 240 znaków.');
 const reminderNote=rawReminderNote.trim();
 if(!Array.isArray(visits)||visits.length>60||visits.some(x=>!x||typeof x.id!=='string'||x.id!=='legacy'&&!idOK(x.id)||
  !short(x.date,10)||!validDay(x.date)||!clock(x.time)||!Number.isInteger(x.minutes)||x.minutes<5||x.minutes>1440||
  !short(x.address,160)||!short(x.note,500)||!['','Odwołany','Wykonany'].includes(x.state))||
  new Set(visits.map(x=>x.id)).size!==visits.length)return e('Sprawdź datę, godzinę i czas montażu. Możesz dodać do 60 terminów.');
 const fittings=visits.map(({id,date,time,minutes,address,note,state})=>({id,date,time,minutes,address,note,state}));
 const picked=m.installChange&&fittings.find(x=>x.id===m.installChange);
 if(m.installChange&&!picked)return e('Nie znaleziono edytowanego montażu.');
 const before=picked&&previousVisits.find(x=>x.id===picked.id);
 const scheduled=picked&&!picked.state&&(!before||before.state||before.date!==picked.date||before.time!==picked.time);
 const status=scheduled&&!b.archived&&!row.archived&&statuses.indexOf(row.status||statuses[0])<7&&statuses.indexOf(b.status)<6?statuses[6]:b.status;
 const closureReason=status==='Zamknięte'&&typeof b.meta?.reason==='string'&&b.meta.reason.length<=240?b.meta.reason.trim():'';
 const history=JSON.parse(row.history||'[]');
 if((row.status||statuses[0])!==status)history.push({status,time:Date.now(),...(scheduled&&status===statuses[6]?{reason:'install-scheduled'}:{}),...(closureReason?{closureReason}:{})});
 if(m.state==='Odwołany'&&oldMeeting.state!=='Odwołany'&&m.date){
  history.push({event:'Pomiar odwołany',detail:[m.date,m.time].filter(Boolean).join(' · '),time:Date.now()});
 }
 for(const v of fittings){
  const prevVisit=previousVisits.find(x=>x.id===v.id);
  if(v.state==='Odwołany'&&prevVisit?.state!=='Odwołany'){
   history.push({event:'Montaż odwołany',detail:[v.date,v.time,v.note].filter(Boolean).join(' · '),time:Date.now()});
  }
 }
 const legacy=fittings[0];
 const fitting=legacy?{date:legacy.date,time:legacy.time,minutes:legacy.minutes,address:legacy.address,note:legacy.note,state:legacy.state}:null;
 const args=[status,b.notes,b.reminder,JSON.stringify({install:fitting,installs:fittings,reminderTime,...(reminderNote?{reminderNote}:{}),state:m.state||'',buffer:m.buffer||0,date:m.date,time:m.time,town:m.town,address:m.address,duration:m.duration,description:m.description}),Number(b.archived),JSON.stringify(history),b.id];
 const stmt=b.revision?await db.prepare('UPDATE lead_work SET revision=revision+1,status=?,notes=?,reminder=?,meeting=?,archived=?,history=? WHERE lead_id=? AND revision=? RETURNING revision').bind(...args,b.revision):
 await db.prepare('INSERT INTO lead_work(status,notes,reminder,meeting,archived,history,lead_id,revision) VALUES(?,?,?,?,?,?,?,1) ON CONFLICT DO NOTHING RETURNING revision').bind(...args);
 if(!b.meta)return await stmt.first()||conflict;
 const {quote='',order='',priority='',reason='',contact='',review=false}=b.meta;
 if(![quote,order].every(v=>typeof v==='string'&&(!v||/^\d{1,8}(?:[.,]\d{1,2})?$/.test(v)))||
 !['','Pilne','Zwykły','Niski'].includes(priority)||!short(reason,240)||!short(contact,500)||typeof review!=='boolean')return e('Sprawdź kwoty i dane sprawy.');
 const previous=await db.prepare('SELECT meta FROM case_info WHERE lead_id=?').bind(b.id).first();
 const old=JSON.parse(previous?.meta||'{}'),calls=old.calls||[];
 if(contact.trim()){
  if(calls.length>=200)return e('Limit 200 wpisów kontaktu. Skorzystaj z notatek.');
  calls.push({at:Date.now(),text:contact.trim()});
 }
 const nextReason=status==='Zamknięte'?reason:(old.reason||'');
 const meta=JSON.stringify({quote,order,priority,reason:nextReason,calls,review:old.review||(review?Date.now():null)});
 // A stale write must also roll back changes to the case details.
 // json_patch updates only work fields so concurrent $.replies updates are never overwritten.
 try{
  const result=await db.batch([db.prepare("INSERT INTO case_info(lead_id,customer,source,meta) VALUES(CASE WHEN COALESCE((SELECT revision FROM lead_work WHERE lead_id=?),0)=? THEN ? ELSE NULL END,?,'Formularz',?) ON CONFLICT(lead_id) DO UPDATE SET meta=json_patch(COALESCE(case_info.meta,'{}'),excluded.meta)").bind(b.id,b.revision,b.id,b.id,meta),stmt]);
  return result[1].results[0]||conflict;
 }catch(err){if(/constraint/i.test(err.message))return conflict;throw err}

}

async function finishDelivery(db,env,recipient,id,attempt,http){
 const state=await notifyInquiry(env,recipient,id,http);
 try{
  await db.batch([
   db.prepare('UPDATE lead_delivery SET state=? WHERE lead_id=? AND attempt=?').bind(state,id,attempt),
   db.prepare('UPDATE lead_v2 SET notify_status=? WHERE id=?').bind(state,id)
  ]);
  return {state};
 }catch{return {state:'pending'}}
}
export async function retryDelivery(db,env,recipient,id,http){
 if(!idOK(id))return e('Nieprawidłowe zgłoszenie.');
 const now=Date.now();
 // One atomic claim. Unknown or accepted results cannot be replayed.
 const claim=await db.prepare(`INSERT INTO lead_delivery(lead_id,attempt,started,state)
 SELECT lead_id,attempt+1,?,'pending' FROM lead_delivery AS last
 WHERE lead_id=? AND state='failed' AND attempt<3 AND started<=?
 AND attempt=(SELECT MAX(attempt) FROM lead_delivery WHERE lead_id=last.lead_id)
 AND EXISTS (SELECT 1 FROM lead_v2 WHERE id=last.lead_id AND notify_status='failed' AND created_at>?)
 RETURNING attempt`).bind(now,id,now-60000,now-23*3600000).first();
 if(!claim)return e('Nie można ponowić. Sprawdź historię lub poczekaj minutę.',409);
 return finishDelivery(db,env,recipient,id,claim.attempt,http);
}
async function replyDigest(parts){
 const bytes=new TextEncoder().encode(JSON.stringify(parts));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
}
async function mutateReplies(db,leadId,transform){
 for(let attempt=0;attempt<4;attempt++){
  const row=await db.prepare("SELECT i.id,i.email,ci.lead_id AS has_case,COALESCE(json_extract(ci.meta,'$.replies'),'[]') AS raw_replies FROM lead_v2 i LEFT JOIN case_info ci ON ci.lead_id=i.id WHERE i.id=?").bind(leadId).first();
  if(!row)return {missing:true};
  const current=JSON.parse(row.raw_replies||'[]');
  const decision=transform(row,Array.isArray(current)?current:[]);
  if(decision.stop)return decision.result;
  const nextJson=JSON.stringify(decision.next);
  let saved;
  if(row.has_case){
   saved=await db.prepare("UPDATE case_info SET meta=json_set(COALESCE(meta,'{}'),'$.replies',json(?)) WHERE lead_id=? AND COALESCE(json_extract(meta,'$.replies'),'[]')=? RETURNING lead_id")
    .bind(nextJson,leadId,row.raw_replies).first();
  }else{
   saved=await db.prepare("INSERT INTO case_info(lead_id,customer,source,meta) VALUES(?,?,'Formularz',json_object('replies',json(?))) ON CONFLICT(lead_id) DO NOTHING RETURNING lead_id")
    .bind(leadId,leadId,nextJson).first();
  }
  if(saved)return {committed:true,row,entry:decision.entry};
 }
 return {conflict:true};
}
export async function sendInquiryReply(db,env,settings,input,http=(...a)=>globalThis.fetch(...a),nowArg){
 const now=typeof nowArg==='number'?nowArg:Date.now();
 const reject=(error,status=400)=>({error,status,outcome:'rejected'});
 const status=replyMailStatus(env,settings);
 if(!status.ready)return reject(status.reason,503);
 const leadId=input?.leadId,requestId=input?.requestId;
 const subject=clean(input?.subject,180,3),message=clean(input?.message,4000,3);
 if(!idOK(leadId)||!idOK(requestId)||!subject||!message)return reject('Uzupełnij temat (min. 3 znaki) i treść wiadomości.',400);
 const confirmedTo=typeof input?.expectedRecipient==='string'?input.expectedRecipient.trim():'';
 if(!email(confirmedTo))return reject('Potwierdź odbiorcę wiadomości w edytorze przed wysłaniem.',400);
 const leadRow=await db.prepare('SELECT id,email FROM lead_v2 WHERE id=?').bind(leadId).first();
 if(!leadRow)return reject('Nie znaleziono zgłoszenia.',404);
 const cardEmail=typeof leadRow.email==='string'?leadRow.email.trim():'';
 if(!email(cardEmail))return reject('Ta sprawa nie ma poprawnego adresu e-mail.',400);
 const actualTo=status.testMode?status.forcedRecipient:cardEmail;
 if(!email(actualTo))return reject('Brak dozwolonego adresu odbiorcy.',503);
 if(confirmedTo!==actualTo){
  return reject('Potwierdzony odbiorca wiadomości nie zgadza się z aktualnym odbiorcą sprawy. Odśwież kartę i sprawdź adres przed wysłaniem.',409);
 }
 const windowMs=replyKeyWindowMs(env),inFlightMs=replyInFlightMs(env);
 const fingerprint=await replyDigest([leadId,actualTo,status.replyTo,subject,message]);
 const claim=await mutateReplies(db,leadId,(_row,replies)=>{
  const byId=replies.find(r=>r.id===requestId);
  if(byId&&byId.fingerprint&&byId.fingerprint!==fingerprint){
   return {stop:true,result:reject('Ten klucz wysyłki dotyczy innej sprawy, odbiorcy lub treści. Odśwież edytor przed wysłaniem.',409)};
  }
  const sameFp=replies.filter(r=>r.fingerprint===fingerprint);
  const sentMatch=(byId?.state==='sent'?byId:null)||[...sameFp].reverse().find(r=>r.state==='sent'&&(r.id===requestId||now-Number(r.firstAt||r.at||0)<windowMs));
  if(sentMatch){
   return {stop:true,result:{ok:true,duplicate:true,outcome:'sent',historySaved:true,reply:sentMatch,deliveryNote:status.deliveryNote}};
  }
  const active=(byId&&(byId.state==='pending'||byId.state==='uncertain')?byId:null)||[...sameFp].reverse().find(r=>r.state==='pending'||r.state==='uncertain');
  if(active){
   const firstAt=Number(active.firstAt||active.at||0),expiresAt=firstAt+windowMs;
   if(active.state==='pending'&&now-Number(active.at||0)<inFlightMs){
    return {stop:true,result:{
     error:'Wysyłka tej wiadomości jest nadal w toku. Zachowano pierwotny klucz — sprawdź historię sprawy i panel dostawcy przed ponowieniem.',
     status:409,outcome:'uncertain',inProgress:true,historySaved:true,requestId:active.id,firstAt,expiresAt
    }};
   }
   if(now>=expiresAt){
    return {stop:true,result:{
     error:'Upłynął bezpieczny okres utrzymywania klucza wysyłki przez dostawcę dla poprzedniej niepewnej próby tej wiadomości. Wysyłka identycznej treści została zablokowana, aby uniknąć duplikatu — sprawdź panel dostawcy.',
     status:409,outcome:'blocked',blocked:true,expired:true,historySaved:true,requestId:active.id,firstAt,expiresAt
    }};
   }
   if(active.id!==requestId){
    return {stop:true,result:{
     error:'Dla tej samej wiadomości istnieje już niepewna próba wysyłki. Zachowano pierwotny klucz — sprawdź historię sprawy i panel dostawcy przed ewentualnym ponowieniem.',
     status:409,outcome:'uncertain',retryWithOriginalKey:true,historySaved:true,requestId:active.id,firstAt,expiresAt
    }};
   }
   const entry={
    ...active,
    id:active.id,
    fingerprint,
    firstAt,
    at:now,
    attempt:Number(active.attempt||1)+1,
    to:actualTo,
    cardEmail,
    subject,
    replyTo:status.replyTo,
    state:'pending'
   };
   return {next:replies.map(r=>r.id===active.id?entry:r),entry};
  }
  if(byId&&byId.state==='rejected'){
   return {stop:true,result:reject('Poprzednia próba z tym kluczem została odrzucona. Zmień treść lub użyj nowego klucza wysyłki.',409)};
  }
  if(replies.length>=200)return {stop:true,result:reject('Osiągnięto limit zapisanych odpowiedzi dla tej sprawy.',409)};
  const entry={id:requestId,fingerprint,firstAt:now,at:now,attempt:1,to:actualTo,cardEmail,subject,replyTo:status.replyTo,state:'pending'};
  return {next:[...replies,entry],entry};
 });
 if(claim.missing)return reject('Nie znaleziono zgłoszenia.',404);
 if(claim.conflict)return {
  error:'Historia wysyłki zmieniła się równocześnie. Nie ponawiaj w ciemno — odśwież kartę i sprawdź historię sprawy oraz panel dostawcy.',
  status:409,outcome:'uncertain',historySaved:false,requestId
 };
 if(!claim.committed)return claim;

 let outcome='uncertain';
 try{
  const result=await http(resendUrl(env),{
   method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
   headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'viki-reply-'+leadId+'-'+claim.entry.id},
   body:JSON.stringify({from:env.VIKI_INQUIRY_FROM.trim(),to:[actualTo],subject,text:message,...(status.replyTo?{reply_to:status.replyTo}:{})})
  });
  if(result.ok)outcome='sent';
  else if(result.status>=400&&result.status<500&&result.status!==408&&result.status!==429)outcome='rejected';
  else outcome='uncertain';
 }catch{outcome='uncertain'}

 const doneAt=typeof nowArg==='number'?nowArg:Date.now();
 let finalEntry={...claim.entry,at:doneAt,state:outcome};
 let historySaved=false,preservedSent=false;
 try{
  const stored=await mutateReplies(db,leadId,(_row,replies)=>{
   const cur=replies.find(r=>r.id===claim.entry.id);
   // Never downgrade a confirmed acceptance with a slower parallel attempt.
   if(cur&&cur.state==='sent'){
    return {stop:true,result:{committed:true,preservedSent:true,entry:cur}};
   }
   // Do not overwrite a newer attempt's state with an older non-sent result.
   if(cur&&Number(cur.attempt||1)>claim.entry.attempt&&outcome!=='sent'){
    return {stop:true,result:{committed:true,superseded:true,entry:cur}};
   }
   const merged={
    ...(cur||claim.entry),
    ...claim.entry,
    firstAt:Number(cur?.firstAt||claim.entry.firstAt),
    at:doneAt,
    attempt:Math.max(Number(cur?.attempt||1),claim.entry.attempt),
    state:outcome
   };
   const next=cur?replies.map(r=>r.id===claim.entry.id?merged:r):[...replies,merged];
   return {next,entry:merged};
  });
  historySaved=!!stored.committed;
  if(stored.preservedSent){
   preservedSent=true;
   finalEntry=stored.entry;
  }else if(stored.entry){
   finalEntry=stored.entry;
  }
 }catch{historySaved=false}

 const firstAt=Number(finalEntry.firstAt||claim.entry.firstAt);
 const expiresAt=firstAt+windowMs;
 if(preservedSent){
  return {ok:true,duplicate:true,outcome:'sent',historySaved:true,reply:finalEntry,deliveryNote:status.deliveryNote};
 }
 if(outcome==='sent'){
  return {
   ok:true,duplicate:false,outcome:'sent',historySaved,reply:finalEntry,deliveryNote:status.deliveryNote,
   ...(historySaved?{}:{warning:'Dostawca poczty przyjął wiadomość, ale nie udało się potwierdzić zapisu w historii sprawy. Odśwież kartę i sprawdź logi dostawcy przed kolejną próbą.'})
  };
 }
 if(outcome==='rejected'){
  return {error:'Dostawca poczty odrzucił wiadomość (nie została przyjęta). Treść została zachowana w edytorze.',status:422,outcome:'rejected',historySaved};
 }
 return {
  error:'Nieznany wynik wysyłki (błąd sieci lub serwera poczty). Wiadomość mogła zostać już przyjęta — sprawdź historię i panel dostawcy przed ponowieniem.'+(historySaved?'':' Nie potwierdzono zapisu próby w historii sprawy.'),
  status:502,outcome:'uncertain',historySaved,requestId:claim.entry.id,firstAt,expiresAt
 };
}
