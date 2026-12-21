export const defaults=Object.freeze({
 companyName:'VikiMeble', contactName:'Piotr Jedziniak', location:'Głobikowa, okolice Dębicy',
 phone:'', email:'', serviceArea:'', about:'', facebookUrl:'', notificationEmail:'', googleMapsUrl:'',
 facebookPageId:'', facebookPostPrefix:'',availability:'',untilMonth:'',availabilityNote:'',reviewUrl:''
});
const lengths={companyName:80,contactName:100,location:100,phone:35,email:200,serviceArea:240,about:900,facebookUrl:260,notificationEmail:200,googleMapsUrl:350,facebookPageId:30,facebookPostPrefix:500,availability:45,untilMonth:7,availabilityNote:200,reviewUrl:350};
const emailOK=x=>/^[A-Z0-9._%+!-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(x);
function parse(data){
 if(!data||typeof data!=='object'||Array.isArray(data))return {error:'Nieprawidłowe dane ustawień.'};
 const v={};
 for(const [key,max] of Object.entries(lengths)){
  let value=data[key];
  if(['availability','untilMonth','availabilityNote','reviewUrl','googleMapsUrl'].includes(key)&&value===undefined)value='';
  if(typeof value!=='string'||value.trim().length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value))return {error:'Sprawdź długość i format pól.'};
  v[key]=value.trim();
 }
 if(!['','Przyjmuję zamówienia','Ograniczona dostępność','Wstrzymane zapisy','Termin ustalany indywidualnie'].includes(v.availability)||v.untilMonth&&!/^20\d\d-(0[1-9]|1[0-2])$/.test(v.untilMonth))return {error:'Sprawdź dostępność i miesiąc.'};
 if(!v.companyName||!v.contactName||!v.location)return {error:'Podaj nazwę pracowni, osobę kontaktową i miejscowość.'};
 if(v.phone&&(!/^\+?[\d ().-]+$/.test(v.phone)||v.phone.replace(/\D/g,'').length<7||v.phone.replace(/\D/g,'').length>15))return {error:'Wpisz poprawny numer telefonu.'};
 if([v.email,v.notificationEmail].some(x=>x&&!emailOK(x)))return {error:'Wpisz poprawny adres e-mail.'};
 if(v.facebookPageId&&!/^\d{5,30}$/.test(v.facebookPageId))return {error:'ID strony na Facebooku musi zawierać tylko cyfry.'};
 if(v.reviewUrl){
  try{
   const u=new URL(v.reviewUrl);
   if(u.protocol!=='https:'||u.port||u.username||u.password||!['g.page','maps.app.goo.gl','search.google.com','www.google.com'].includes(u.hostname)||
    !(/^\/r\/[a-zA-Z0-9_-]+\/review\/?$/.test(u.pathname)&&u.hostname==='g.page'||u.pathname==='/local/writereview'&&u.searchParams.has('placeid')&&['search.google.com','www.google.com'].includes(u.hostname)||u.hostname==='maps.app.goo.gl'&&/^\/[A-Za-z0-9]+\/?$/.test(u.pathname)))throw Error();
   v.reviewUrl=u.href;
  }catch{return {error:'Sprawdź link do wystawienia opinii z profilu Google.'}}
 }
 if(v.googleMapsUrl){
  try{
   const u=new URL(v.googleMapsUrl), full=['google.com','www.google.com','google.pl','www.google.pl'].includes(u.hostname)&&/^\/maps(?:\/|$)/.test(u.pathname), short=u.hostname==='maps.app.goo.gl'&&/^\/[A-Za-z0-9]+$/.test(u.pathname);
   if(u.protocol!=='https:'||u.username||u.password||u.port||!(full||short))throw Error();
   v.googleMapsUrl=u.href;
  }catch{return {error:'Wpisz poprawny link do wizytówki w Mapach Google.'};}
 }
 if(v.facebookUrl){
  try{
   const u=new URL(v.facebookUrl), host=u.hostname.toLowerCase();
   if(u.protocol!=='https:'||!['facebook.com','www.facebook.com','m.facebook.com','fb.com','www.fb.com'].includes(host)||u.username||u.password||u.port||u.pathname==='/'||!/^\/[A-Za-z0-9.\/_-]+$/.test(u.pathname))throw Error();
   const id=u.pathname==='/profile.php'?u.searchParams.get('id'):null;
   if(u.pathname==='/profile.php'&&!/^\d{5,30}$/.test(id||''))throw Error();
   v.facebookUrl='https://www.facebook.com'+u.pathname+(id?'?id='+id:'');
  }catch{return {error:'Podaj pełny adres firmowej strony Facebook zaczynający się od https://.'}}
 }
 if(data.offerAutoplay!==undefined){
  if(typeof data.offerAutoplay!=='boolean')return {error:'Sprawdź ustawienie automatycznej zmiany kategorii.'};
  v.offerAutoplay=data.offerAutoplay;
 }
 if(data.offerSeconds!==undefined){
  if(!Number.isInteger(data.offerSeconds)||data.offerSeconds<3||data.offerSeconds>30)return {error:'Ustaw czas zmiany kategorii od 3 do 30 sekund.'};
  v.offerSeconds=data.offerSeconds;
 }
 if(data.offer!==undefined){
  const keys=new Set(['kuchnia','sypialnia','salon','lazienka','inne']);
  if(!Array.isArray(data.offer)||data.offer.length!==keys.size||
     !data.offer.every(x=>x&&keys.delete(x.key)&&typeof x.visible==='boolean'&&
       typeof x.name==='string'&&x.name.length<=32&&typeof x.text==='string'&&x.text.length<=150)||
     !data.offer.some(x=>x.visible))return {error:'Sprawdź kategorie oferty. Zostaw przynajmniej jedną widoczną.'};
  v.offer=data.offer.map(({key,name,text,visible})=>({key,name:name.trim(),text:text.trim(),visible}));
 }
 return {settings:v};
}
export function publicSettings(v){
 const {companyName,contactName,location,phone,email,serviceArea,about,facebookUrl,googleMapsUrl}=v;
 const availability=v.availability&&(!v.untilMonth||v.untilMonth>=warsawDay().slice(0,7))?[v.availability,v.untilMonth?.split('-').reverse().join('.'),v.availabilityNote].filter(Boolean).join(' · '):'';
 return {availability,companyName,contactName,location,phone,email,serviceArea,about,facebookUrl,googleMapsUrl};
}
export async function readSettings(db){
 const row=await db.prepare("SELECT revision,json_remove(config,'$.hero','$.trashRetention') AS config FROM site_settings WHERE id=1").first();
 return row?{revision:row.revision,settings:{...defaults,...JSON.parse(row.config)}}:{revision:0,settings:{...defaults}};
}
export async function writeSettings(db,b){
 const checked=parse(b?.settings);
 if(!Number.isSafeInteger(b?.revision)||b.revision<0)return {error:'Odśwież ustawienia i spróbuj ponownie.',status:400};
 if(checked.error)return {...checked,status:400};
 const r=await db.prepare('INSERT INTO site_settings (id,revision,config) SELECT 1,1,? WHERE ?=0 OR EXISTS (SELECT 1 FROM site_settings WHERE id=1) ON CONFLICT(id) DO UPDATE SET revision=site_settings.revision+1,config=json_patch(site_settings.config,excluded.config) WHERE site_settings.revision=? RETURNING revision')
  .bind(JSON.stringify(checked.settings),b.revision,b.revision).first();
 if(!r)return {error:'Ustawienia zmieniono w innym oknie. Odśwież kartę, zanim zapiszesz ponownie.',status:409};
 return {revision:r.revision,settings:checked.settings};
}
export function warsawDay(date=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
