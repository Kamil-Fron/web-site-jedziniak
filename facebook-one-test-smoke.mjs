import assert from 'node:assert/strict';
import {oneFacebookTest} from './facebook-one-test.mjs';
let n=0, row, phase, storedId;
const ids=[], page='1111111111111111';
const db={prepare(sql){return {bind(...values){return {
 async first(){if(sql.startsWith('SELECT phase'))return phase?{phase,post_id:storedId}:null;if(sql.startsWith('SELECT filename'))return {filename:'demo-'+values[0],mime:'image/jpeg',alt:'Zdjęcie przykładowe: test'};if(sql.startsWith('INSERT')){if(phase)return null;phase='started';return {id:values[0]}} },
 async run(){[phase,storedId]=values;}
 }}}}};
const f=async (url,req)=>{n++;assert.equal(new URL(url).hostname,'graph.facebook.com');assert.equal(req.headers.Authorization,'Bearer mock');if(url.includes('me?'))return Response.json({id:row||page,name:'Strona testowa'});if(url.endsWith('/photos')){assert.equal(req.body.get('published'),'false');assert.ok(req.body.get('source') instanceof Blob);const id=String(10+ids.length);ids.push(id);return Response.json({id});}if(url.endsWith('/feed')){assert.deepEqual(ids,['10','11']);assert.equal(JSON.parse(req.body.get('attached_media[1]')).media_fbid,'11');return Response.json({id:page+'_101'})}return Response.json({id:page+'_101',permalink_url:'https://www.facebook.com/'+page+'/posts/101'});};
const e={FACEBOOK_DEMO_PAGE_ID:page,STAGE_MODE:'test',DB:db,FACEBOOK_PAGE_ACCESS_TOKEN:'mock'}, img=async()=>new Uint8Array([255,216,255,1]);
assert.equal((await oneFacebookTest({...e,STAGE_MODE:'production'},'send-one',img,f)).status,404);assert.equal(n,0);
row='222';assert.equal((await oneFacebookTest(e,'send-one',img,f)).status,409);assert.equal(n,1);
row=undefined;assert.equal((await oneFacebookTest(e,'status',img,f)).phase,'ready');
const out=await oneFacebookTest(e,'send-one',img,f);assert.equal(out.verified,true);assert.equal(out.postId,page+'_101');assert.equal(phase,'published');
const after=n;assert.equal((await oneFacebookTest(e,'send-one',img,f)).status,409);assert.equal(n,after+1);console.log('PASS page mismatch, production guard, status, two attachments, verified receipt and duplicate guard');
