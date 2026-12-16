import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {readSettings,writeSettings,publicSettings} from './site-settings.mjs';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(await readFile(new URL('./002-site-settings.sql',import.meta.url),'utf8'));
sqlite.exec("CREATE TABLE photos (id INTEGER PRIMARY KEY,filename TEXT,category TEXT,alt TEXT); INSERT INTO photos VALUES (1,'one.jpg','kuchnia','Test 1'),(2,'two.jpg','salon','Test 2');");
const db={prepare(sql){const stmt=sqlite.prepare(sql);const op=(items)=>({first:async()=>stmt.get(...items),all:async()=>({results:stmt.all(...items)})});return {...op([]),bind:(...args)=>op(args)}}};
async function check(name,work){await work();console.log('PASS '+name)}
const original=await readSettings(db);
await check('domyślne dane bez nadpisywania',async()=>{assert.equal(original.revision,0);assert.equal(original.settings.companyName,'VikiMeble')});
await check('walidacja telefonu, e-maila i adresu Facebook',async()=>{
 for(const patch of [{phone:'123'},{email:'aaa'},{facebookUrl:'javascript:alert(1)'},{facebookUrl:'https://facebook.com.invalid/test'},{facebookPageId:'x'}])
  assert.equal((await writeSettings(db,{revision:0,settings:{...original.settings,...patch}})).status,400);
});
const newSettings={...original.settings,companyName:'Fikcyjna pracownia',notificationEmail:'proba@example.invalid',facebookUrl:'https://m.facebook.com/pagestub?utm_campaign=x',facebookPageId:'123456789',facebookPostPrefix:'Opis lokalny'};
await check('zapis i odczyt danych oraz brak prywatnych pól w widoku publicznym',async()=>{
 assert.equal((await writeSettings(db,{revision:0,settings:newSettings})).revision,1);
 const current=await readSettings(db);
 assert.equal(current.settings.facebookUrl,'https://www.facebook.com/pagestub');
 assert.equal(current.settings.notificationEmail,'proba@example.invalid');
 const v=publicSettings(current.settings);
 assert.equal(v.companyName,'Fikcyjna pracownia');
 assert.ok(!('notificationEmail' in v)&&!('facebookPageId' in v)&&!('facebookPostPrefix' in v));
});
await check('wykrywanie zapisu z nieaktualnej wersji',async()=>{
 assert.equal((await writeSettings(db,{revision:0,settings:newSettings})).status,409);
 assert.equal((await writeSettings(db,{revision:1,settings:newSettings})).revision,2);
});
console.log('RESULT 4/4');