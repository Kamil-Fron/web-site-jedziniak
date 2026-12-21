import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
const localMode=!process.env.VIKI_TEST_URL;
const password=process.env.VIKI_TEST_ADMIN_PASSWORD||(localMode?crypto.randomUUID():null);if(!password)throw Error('Missing test credential');
const preview=process.env.VIKI_TEST_PREVIEW_PASSWORD;
let child,base=process.env.VIKI_TEST_URL, cookie='';
if(localMode) {
 child=spawn(process.execPath,['stage-local.mjs'],{env:{...process.env,VIKI_LOCAL_PASSWORD:password},stdio:['ignore','pipe','inherit']});
 base=await new Promise((ok,no)=>{
   const timer=setTimeout(()=>no(Error('Serwer nie wystartował')),10000);
   child.once('error',no);
   child.stdout.once('data',x=>{clearTimeout(timer);const m=x.toString().match(/READY (http:\/\/[^\s]+)/);m?ok(m[1]):no(Error('Nie podano adresu.'))});
   child.once('exit',()=>no(Error('Serwer zakończył pracę.')));
 });
}
const tests=[];
const req=async(p,m='GET',b,admin=true,unauth=false,origin=base)=>{
 const headers={};if(preview&&!unauth)headers.Authorization='Basic '+Buffer.from('podglad:'+preview).toString('base64');
 if(admin&&cookie)headers.Cookie=cookie;
 if(m!=='GET')headers.Origin=origin;
 if(b&&!(b instanceof FormData)){headers['Content-Type']='application/json'; b=JSON.stringify(b)}
 return fetch(base+p,{method:m,body:b,headers,redirect:'manual'});
};
async function check(name,fn){await fn();tests.push(name);console.log('PASS '+name)}
const one=async(p,m,b,code,admin=true)=>{const r=await req(p,m,b,admin);assert.equal(r.status,code,p+' '+await r.clone().text());return r};
let photo,review,contact;
try{
 await check('Strona, galeria, pięć kategorii, nieindeksowanie',async()=>{
   if(!localMode)assert.equal((await req('/','GET',null,false,true)).status,401);
   for(const p of ['/','/galeria.html','/kuchnia.html','/salon.html','/sypialnia.html','/lazienka.html','/inne.html']){
      const r=await req(p);assert.equal(r.status,200,p);
      assert.match(r.headers.get('x-robots-tag')||'',/noindex/);
      assert.match(await r.text(),/Wersja testowa VikiMeble/);
   }
 });
 await check('Ekran logowania otwiera się bez pętli przekierowań',async()=>{
   for(const p of ['/login','/admin/login.html']){
     const r=await one(p,'GET',undefined,200,false);
     assert.match(await r.text(),/Zaloguj się do panelu/);
   }
 });
 await check('Panel i dane prywatne są chronione',async()=>{
    assert.equal((await req('/admin/dashboard.html','GET',null,false)).status,303);
    await one('/api/admin/inbox','GET',undefined,401,false);
    await one('/api/gallery?mode=full','GET',undefined,401,false);
    await one('/api/register','POST',{username:'suite',password:'test'},404,false);
 });
 await check('Logowanie i plik panelu',async()=>{
    await one('/api/login','POST',{username:'admin',password:'wrong-synthetic'},401,false);
    const r=await one('/api/login','POST',{username:'admin',password},200,false);
    const set=r.headers.get('set-cookie'); assert.match(set,/HttpOnly/);
    if(!localMode)assert.match(set,/Secure/);
    cookie=set.split(';')[0];
    const page=await one('/admin/dashboard.html','GET',undefined,200);
    assert.match(await page.text(),/Zapytania i rozmowy/);
 });
 await check('Zdjęcie dodane przez panel widoczne w publicznej kategorii',async()=>{
   const p=new FormData();p.append('category','kuchnia');
   p.append('images',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==','base64')],{type:'image/png'}),'test-fixture.png');
   const r=await one('/api/upload','POST',p,201);[photo]=await r.json();
   const g=await one('/api/gallery?category=kuchnia','GET',undefined,200,false);
   assert.ok((await g.json()).some(x=>x.id===photo.id&&x.src===photo.src));
   const img=await one(photo.src,'GET',undefined,200,false);assert.equal(img.headers.get('content-type'),'image/png');
 });
 await check('Opinia prywatna, publikacja, edycja i odczyt',async()=>{
   const r=await one('/api/admin/testimonials','POST',{author:'Próba automatyczna',quote:'Treść wyłącznie do testu.' ,rating:5,published:false,order:1},201);
   review=await r.json();
   const get=async()=>await (await one('/api/testimonials','GET',undefined,200,false)).json();
   assert.ok(!(await get()).some(x=>x.id===review.id));
   await one('/api/admin/testimonials/'+review.id,'PUT',{author:'Próba automatyczna',quote:'Po edycji.',rating:4,published:true,order:2},200);
   assert.ok((await get()).some(x=>x.id===review.id&&x.quote==='Po edycji.'&&x.rating===4));
 });
 await check('Stary formularz wycofany (410); nowy formularz zapisuje i skrzynki wymagają logowania',async()=>{
   const legacy={name:'Próba automatyczna',email:'test@example.invalid',message:'Zgłoszenie testowe, nie od klienta.'};
   const cross=await req('/api/contact','POST',legacy,false,false,'https://inny.example.invalid');assert.equal(cross.status,403);
   await one('/api/contact','POST',legacy,410,false);
   await one('/api/admin/inbox','GET',undefined,200);
   const form=new FormData();
   form.set('name','Próba automatyczna');form.set('email','test@example.invalid');form.set('message','Zgłoszenie testowe, nie od klienta.');
   const created=await fetch(base+'/api/v2/inquiry',{method:'POST',headers:{Origin:base},body:form});
   assert.equal(created.status,201);
   contact=(await (await one('/api/admin/inquiries-v2','GET',undefined,200)).json()).find(x=>x.message==='Zgłoszenie testowe, nie od klienta.');
   assert.ok(contact);assert.equal(contact.notify_status,'not_configured');
 });
 await check('Usuwanie danych próbnych',async()=>{
   await one('/api/gallery/'+photo.id,'DELETE',undefined,200);
   await one(photo.src,'GET',undefined,404,false);
   await one('/api/admin/testimonials/'+review.id,'DELETE',undefined,200);
   await one('/api/admin/inquiries-v2/'+contact.id,'DELETE',undefined,200);
 });
 await check('Wylogowanie unieważnia sesję',async()=>{
   await one('/api/logout','POST',undefined,200);
   await one('/api/admin/inbox','GET',undefined,401);
 });
 console.log('RESULT '+tests.length+' / '+tests.length);
}finally{
 if(child)child.kill();
}
