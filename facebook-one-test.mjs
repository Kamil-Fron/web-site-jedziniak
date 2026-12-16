
const key='viki-fixture-2026-12-16';
const message='TEST integracji VikiMeble. Dwa zdjecia przykladowe z Unsplash. To nie sa realizacje pracowni.';
const photos=[3,4];
const err=(error,status)=>({error,status});
function graphError(body,status){
 const e=body?.error;
 return [status,Number.isInteger(e?.code)?e.code:null,Number.isInteger(e?.error_subcode)?e.error_subcode:null].filter(v=>v!==null).join('/');
}
export async function oneFacebookTest(env,mode,readImage,http=(...args)=>globalThis.fetch(...args)){
 const page=env.FACEBOOK_DEMO_PAGE_ID; if(!/^\d{5,30}$/.test(page||''))return err('Brak konfiguracji testowej.',409);
 if(env.STAGE_MODE!=='test')return err('Test dostepny tylko w podgladzie.',404);
 const token=env.FACEBOOK_PAGE_ACCESS_TOKEN;
 if(typeof token!=='string'||!token.trim())return err('Brak sekretu Facebooka w Cloudflare.',503);
 const db=env.DB;
 const graph=async(path,body)=>{
   const response=await http('https://graph.facebook.com/v27.0/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token},body,redirect:'manual',signal:AbortSignal.timeout(8000)});
   let result;try{result=await response.json()}catch{result={}}
   if(!response.ok||result?.error)throw Error('Meta '+graphError(result,response.status));
   return result;
 };
 const receipt=async()=>db.prepare('SELECT phase,post_id FROM facebook_test_receipt WHERE id=?').bind(key).first();
 const status=async(phase,postId=null)=>db.prepare('UPDATE facebook_test_receipt SET phase=?,post_id=? WHERE id=?').bind(phase,postId,key).run();
 let identity;
 try {identity=await graph('me?fields=id,name');}catch(e){return err(/^Meta [0-9/]+$/.test(e.message)?e.message:'Meta nie odpowiedziala ('+(e?.name==='TimeoutError'?'timeout':e?.name==='TypeError'?'polaczenie':e?.name==='AbortError'?'przerwane':'inna odpowiedz')+').',502)}
 if(identity.id!==page)return err('Token nie nalezy do zatwierdzonej strony testowej.',409);
 if(mode==='status'){
   const prior=await receipt();
   return {pageId:page,pageName:identity.name,phase:prior?.phase||'ready',postId:prior?.post_id||null};
 }
 if(mode!=='send-one')return err('Nieznany tryb.',400);
 if(await receipt())return err('Proba zostala juz uruchomiona. Nie ponawiam publikacji.',409);
 const media=[];
 for(const id of photos){
   const row=await db.prepare("SELECT filename,mime,alt FROM photos WHERE id=? AND category='kuchnia'").bind(id).first();
   if(!row||row.mime!=='image/jpeg'||!/^zdjecie przykladowe: /i.test(row.alt.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l')))return err('Brak potwierdzonego zdjecia przykladowego.',409);
   const img=await readImage(row.filename);
   if(!img||img.byteLength<4||img.byteLength>750000)return err('Plik przykladowy niedostepny.',409);
   media.push({id,img});
 }
 const lock=await db.prepare("INSERT INTO facebook_test_receipt(id,phase,created_at) VALUES(?,'started',?) ON CONFLICT(id) DO NOTHING RETURNING id").bind(key,Math.floor(Date.now()/1000)).first();
 if(!lock)return err('Proba w toku lub zakonczona.',409);
 let phase='photo-upload';
 try{
   const attached=[];
   for(const {id,img} of media){
     const f=new FormData();
     f.set('source',new Blob([img],{type:'image/jpeg'}),'przyklad-kuchnia-'+id+'.jpg');
     f.set('published','false');
     const photo=await graph(page+'/photos',f);
     if(!/^\d+$/.test(photo.id))throw Error('Brak identyfikatora zdjecia');
     attached.push({media_fbid:photo.id});
   }
   phase='publish';
   await status('sending-post');
   const f=new URLSearchParams({message});
   for(const [i,x] of attached.entries())f.set('attached_media['+i+']',JSON.stringify(x));
   const post=await graph(page+'/feed',f);
   if(!new RegExp('^'+page+'_\\d+$').test(post.id))throw Error('Brak identyfikatora posta');
   await status('published',post.id);
   try{
     const check=await graph(post.id+'?fields=id,permalink_url');
     const url=new URL(check.permalink_url);
     if(check.id===post.id&&url.protocol==='https:'&&['facebook.com','www.facebook.com'].includes(url.hostname))return {pageId:page,postId:post.id,phase:'published',permalink:url.href,verified:true};
   }catch{}
   return {pageId:page,postId:post.id,phase:'published',verified:false};
 }catch(e){
   await status(phase==='publish'?'check-before-retry':'upload-failed').catch(()=>{});
   return err((/^Meta [0-9/]+$/.test(e.message)?e.message:'Niepelna odpowiedz Meta')+'; etap '+phase+'. Nie ponawiam automatycznie.',502);
 }
}