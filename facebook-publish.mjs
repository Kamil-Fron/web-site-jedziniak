const apiBase='https://graph.facebook.com/v27.0/';

const err=(error,status)=>({error,status});
const failed=(message)=>err(message,502);
const numeric=x=>typeof x==='string'&&/^\d{5,30}$/.test(x);
function graphFetcher(token,http){
 return async(path,body)=>{
  const response=await http(apiBase+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token},body,redirect:'manual',signal:AbortSignal.timeout(8000)});
  let result;try{result=await response.json()}catch{result={};}
  if(!response.ok||result?.error){
   const code=result?.error?.code, sub=result?.error?.error_subcode;
   throw new Error('Meta '+[response.status,Number.isInteger(code)?code:null,Number.isInteger(sub)?sub:null].filter(v=>v!==null).join('/'));
  }
  return result;
 };
}
function note(e){return /^Meta [\d/]+$/.test(e?.message)?' ('+e.message+')':'';}
async function connect(env,settings,http){
 const page=settings.facebookPageId||env.FACEBOOK_DEFAULT_PAGE_ID;
 if(env.FACEBOOK_PUBLISH_ENABLED!=='true'||!numeric(page)||!env.FACEBOOK_PAGE_ACCESS_TOKEN)
  return err('Brak aktywnego połączenia z Facebookiem.',503);
 const graph=graphFetcher(env.FACEBOOK_PAGE_ACCESS_TOKEN.trim(),http);
 let who;try{who=await graph('me?fields=id,name');}catch(e){if(/\/190(?:\/|$)/.test(e?.message||''))return failed('Token Facebooka stracił ważność. Użyj długoterminowego tokenu tej strony i zapisz go w Cloudflare'+note(e)+'.');return failed('Nie udało się potwierdzić połączenia z Meta'+note(e)+'.');}
 if(who?.id!==page)return err('Token i ID nie wskazują tej samej strony. Nic nie wysłano.',409);
 return {page,name:typeof who.name==='string'?who.name.slice(0,200):'Strona Facebook',graph};
}
export function normalizePost(body){
 const ids=body?.photoIds;
 const caption=typeof body?.message==='string'?body.message.trim():'';
 if(!numeric(body?.pageId)||!Array.isArray(ids)||ids.length<1||ids.length>6||ids.some(x=>!Number.isSafeInteger(x)||x<=0)||new Set(ids).size!==ids.length||caption.length<3||caption.length>1200)
  return err('Wybierz od 1 do 6 zdjęć, stronę i wpisz opis od 3 do 1200 znaków.',400);
 return {ids,caption,page:body.pageId};
}
export async function facebookStatus(env,settings,http=(...a)=>globalThis.fetch(...a)){
 const result=await connect(env,settings,http);if(result.error)return result;
 return {connected:true,pageId:result.page,pageName:result.name,postPrefix:settings.facebookPostPrefix||''};
}
export async function publishFacebook(env,settings,input,readImage,http=(...a)=>globalThis.fetch(...a)){
 const v=normalizePost(input);if(v.error)return v;
 const page=settings.facebookPageId||env.FACEBOOK_DEFAULT_PAGE_ID;
 if(v.page!==page)return err('Strona docelowa została zmieniona. Odśwież panel przed publikacją.',409);
 const identity=await connect(env,settings,http);if(identity.error)return identity;
 const {graph}=identity,db=env.DB;
 const batch=[...v.ids].sort((a,b)=>a-b).join(',');
 const get=()=>db.prepare('SELECT phase,post_id,permalink FROM facebook_posts WHERE page_id=? AND batch_key=?').bind(page,batch).first();
 const toResult=(row,duplicate=false)=>({published:true,pageId:page,pageName:identity.name,postId:row.post_id,permalink:row.permalink,duplicate});
 const existing=await get();
 if(existing?.phase==='published')return toResult(existing,true);
 if(existing)return err('Ta partia była już wysyłana. Sprawdź fanpage przed wykonaniem kolejnej próby.',409);
 const items=[];
 for(const id of v.ids){
  const row=await db.prepare('SELECT filename,mime,alt FROM photos WHERE id=?').bind(id).first();
  if(!row||!['image/jpeg','image/png','image/webp'].includes(row.mime))return err('Jednego ze zdjęć nie ma już w galerii.',409);
  if(page!==env.FACEBOOK_DEMO_PAGE_ID&&typeof row.alt==='string'&&/^zdjęcie przykładowe:/i.test(row.alt))return err('Przykładowych zdjęć nie można publikować poza stroną testową.',409);
  const bytes=await readImage(row.filename);
  if(!bytes||!ArrayBuffer.isView(bytes)&&!(bytes instanceof ArrayBuffer)||bytes.byteLength<4||bytes.byteLength>750000)return err('Nie można odczytać jednego ze zdjęć.',409);
  items.push({bytes,mime:row.mime,filename:row.filename});
 }
 const lock=await db.prepare("INSERT INTO facebook_posts(page_id,batch_key,phase,created_at) VALUES(?,?,'started',?) ON CONFLICT(page_id,batch_key) DO NOTHING RETURNING phase").bind(page,batch,Math.floor(Date.now()/1000)).first();
 if(!lock)return err('Wysyłka tej partii jest już zarejestrowana. Nie wysyłam jej ponownie.',409);
 const flag=(phase,id=null,link=null)=>db.prepare('UPDATE facebook_posts SET phase=?,post_id=?,permalink=? WHERE page_id=? AND batch_key=?').bind(phase,id,link,page,batch).run();
 let startedPost=false, postId;
 try{
  const ids=[];
  for(const item of items){
   const media=new FormData();
   media.set('source',new Blob([item.bytes],{type:item.mime}),item.filename);
   media.set('published','false');
   const photo=await graph(page+'/photos',media);
   if(!numeric(photo?.id))throw Error('Missing media ID');
   ids.push(photo.id);
  }
  await flag('sending');
  startedPost=true;
  const postBody=new URLSearchParams({message:v.caption});
  for(const [i,id] of ids.entries())postBody.set('attached_media['+i+']',JSON.stringify({media_fbid:id}));
  const post=await graph(page+'/feed',postBody);
  if(typeof post?.id!=='string'||!post.id.startsWith(page+'_')||!numeric(post.id.slice(page.length+1)))throw Error('Missing post ID');
  postId=post.id;
 }catch(e){
  await flag(startedPost?'check_page':'upload_failed').catch(()=>{});
  return failed((startedPost?'Meta nie potwierdziła wyniku publikacji. Sprawdź fanpage.':'Nie utworzono posta; nie udało się przygotować zdjęć.')+note(e)+' Nie ponawiam automatycznie.');
 }
 let permalink='https://www.facebook.com/'+page+'/posts/'+postId.slice(page.length+1);
 try{
  const check=await graph(postId+'?fields=id,permalink_url'),u=new URL(check.permalink_url);
  if(check.id===postId&&u.protocol==='https:'&&['facebook.com','www.facebook.com'].includes(u.hostname))permalink=u.href;
 }catch{}
 await flag('published',postId,permalink).catch(()=>{});
 return toResult({post_id:postId,permalink});
}