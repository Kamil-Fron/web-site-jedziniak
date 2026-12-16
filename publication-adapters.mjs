// Server only. No transport by default. The caller must handle OAuth, account approval and the durable send lock.
function requireDraft(message){
 if(typeof message!=='string'||!message.trim()||message.length>1200)throw Error('Sprawdź treść szkicu.');
 return message.trim();
}
function account(value){
 if(typeof value!=='string'||!/^\d{1,32}$/.test(value))throw Error('Brak potwierdzonego konta.');
 return value;
}
export function googlePost({accountId,locationId,message}){
 return {method:'POST',url:'https://mybusiness.googleapis.com/v4/accounts/'+account(accountId)+'/locations/'+account(locationId)+'/localPosts',
  body:{languageCode:'pl',topicType:'STANDARD',summary:requireDraft(message)}};
}
export function instagramPost({version,accountId,publicOrigin,filename,message}){
 if(!/^v\d+\.\d+$/.test(version)||!/^https:\/\/[a-z0-9.-]+$/.test(publicOrigin)||!(/^[a-f0-9-]{36}\.jpg$/.test(filename)))throw Error('Potrzebna jest publiczna fotografia JPEG z galerii.');
 const path='https://graph.instagram.com/'+version+'/'+account(accountId);
 return {
  create:{method:'POST',url:path+'/media',body:{image_url:publicOrigin+'/images/'+filename,caption:requireDraft(message)}},
  status:id=>({method:'GET',url:'https://graph.instagram.com/'+version+'/'+account(id)+'?fields=status_code'}),
  publish:(id,state)=>{
   if(state!=='FINISHED')throw Error('Materiał nie jest gotowy.');
   return {method:'POST',url:path+'/media_publish',body:{creation_id:account(id)}};
  }
 };
}
export async function prepareCopy(provider,{enabled=false,budget=0,facts,tone}){
 if(!enabled||!provider||!Number.isInteger(budget)||budget<=0)return {status:'disabled'};
 if(!['Elegancki','Naturalny','Techniczny','Krótki i konkretny'].includes(tone))throw Error('Nieznany ton.');
 const brief=requireDraft(facts);
 try{
  if(!await provider.reserve(budget))return {status:'limit'};
  const result=await provider.suggest({facts:brief,tone,signal:AbortSignal.timeout(8000)});
  if(!result||typeof result!=='object')throw Error();
  const draft={};
  for(const key of ['title','summary','description','tags','colors','style','layout','alt','seoTitle','seoDescription','facebook','google']){
   if(typeof result[key]==='string'&&result[key].length<=2000)draft[key]=result[key].trim();
  }
  if(!Object.keys(draft).length)throw Error();
  return {status:'review',draft};
 }catch{return {status:'unavailable'}}
}
