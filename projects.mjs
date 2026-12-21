import {archiveDate,newPhotoArchiveToken} from './gallery-trash.mjs';
export const sample = alt => /^zdjęcie przykładowe:/i.test(alt);
export function galleryPhoto(row,admin=false){
 const {id,filename,category,alt,project,position,slug,title,published,revision}=row;
 const photo={id,filename,category,alt,src:'/images/'+filename};
 if(admin&&row.archived_at){photo.archivedAt=archiveDate(row.archived_at);photo.archiveToken=row.archived_at;}
 if(project){
  const {_archive,...details}=JSON.parse(row.details);
  photo.project={...details,id:project,slug,title,position,
   ...(admin?{published:!!published,revision,...(_archive?{archivedAt:_archive.at,wasPublished:_archive.wasPublished===1}:{})}:{})};
 }
 return photo;
}
const conflict={error:'Lista zdjęć lub realizacja zmieniła się. Odśwież panel i sprawdź wybór.',status:409};
export const activeProject="json_type(details,'$._archive') IS NULL";
export async function setProjectArchive(db,b){
 if(!b||typeof b.id!=='string'||!b.id||b.id.length>64||!Number.isSafeInteger(b.revision)||b.revision<1||!['archive','restore'].includes(b.action))return {error:'Sprawdź realizację i operację.',status:400};
 // Change both visibility and the marker in the same statement so all existing public reads remain protected.
 const row=await (b.action==='archive'
  ?db.prepare("UPDATE projects SET details=json_set(details,'$._archive',json_object('at',?,'wasPublished',published)),published=0,revision=revision+1 WHERE id=? AND revision=? AND "+activeProject+" RETURNING revision").bind(Date.now(),b.id,b.revision)
  :db.prepare("UPDATE projects SET published=json_extract(details,'$._archive.wasPublished'),details=json_remove(details,'$._archive'),revision=revision+1 WHERE id=? AND revision=? AND NOT ("+activeProject+") RETURNING revision").bind(b.id,b.revision)).first();
 if(row)return {ok:true,revision:row.revision};
 return await db.prepare('SELECT 1 FROM projects WHERE id=?').bind(b.id).first()?conflict:{error:'Nie znaleziono realizacji.',status:404};
}
export async function setProjectVisibility(db,b){
 if(!b||typeof b.id!=='string'||!b.id||b.id.length>64||!Number.isSafeInteger(b.revision)||b.revision<1||typeof b.enabled!=='boolean'||!['published','featured','featuredHome'].includes(b.field))return {error:'Sprawdź ustawienia widoczności realizacji.',status:400};
 const update=b.field==='published'?'published=?':b.field==='featured'?"details=json_set(details,'$.featured',json(?))":"details=json_set(details,'$.featuredHome',json(?))";
 const row=await db.prepare('UPDATE projects SET '+update+',revision=revision+1 WHERE id=? AND revision=? AND '+activeProject+' RETURNING revision')
  .bind(b.field==='published'?Number(b.enabled):JSON.stringify(b.enabled),b.id,b.revision).first();
 if(row)return {ok:true,revision:row.revision};
 return await db.prepare('SELECT 1 FROM projects WHERE id=?').bind(b.id).first()?conflict:{error:'Nie znaleziono realizacji.',status:404};
}
export function newProject(db,category,title){
 const id=crypto.randomUUID();
 const slug=(title.toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,64).replace(/-+$/,'')||category)+'-'+id.slice(0,10);
 return {id,statement:db.prepare('INSERT INTO projects(id,category,title,slug) VALUES(?,?,?,?)').bind(id,category,title,slug)};
}
export async function uploadGroup(db,form,category,files,label){
 const target=form.get('destination');
 if(!target||target==='inspiration')return [];
 let id=target,queries=[];
 if(target==='new'){
  const title=form.get('title')||label;
  if(typeof title!=='string'||title.length>100)return null;
  const created=newProject(db,category,title.trim()||label);
  id=created.id;queries.push(created.statement);
 }else{
  if(typeof target!=='string'||!await db.prepare('SELECT id FROM projects WHERE id=? AND category=? AND '+activeProject+' AND (SELECT COUNT(*) FROM project_photos WHERE project=projects.id)<=?').bind(target,category,60-files.length).first())return null;
  queries.push(db.prepare('UPDATE projects SET revision=CASE WHEN '+activeProject+' AND (SELECT COUNT(*) FROM project_photos WHERE project=projects.id)<=? THEN revision+1 ELSE NULL END WHERE id=?').bind(60-files.length,id));
 }
 for(const file of files)queries.push(db.prepare('INSERT INTO project_photos VALUES(?,?,(SELECT COALESCE(MAX(position),-1)+1 FROM project_photos WHERE project=?))').bind(file.file,id,id));
 return queries;
}
export async function saveProject(db,b,cats){
 const invalid={error:'Sprawdź tytuł, kategorię i wybór zdjęć. Przykładów nie można grupować jako realizacji.',status:400};
 if(!b||!cats.includes(b.category)||typeof b.title!=='string'||!b.title.trim()||b.title.length>100||
 typeof b.published!=='boolean'||!Array.isArray(b.ids)||!b.ids.length||b.ids.length>60||
 b.ids.some(id=>!Number.isSafeInteger(id)||id<1)||new Set(b.ids).size!==b.ids.length)return invalid;
 const details={featured:b.featured===true,featuredHome:b.featuredHome===true};
 for(const [key,max] of Object.entries({summary:240,description:2000,town:80,year:4,colors:160,style:120,layout:160,materials:300,accessories:300,fronts:160,top:160,tags:200,seoTitle:80,seoDescription:180})){
  const value=b[key]??'';
  if(typeof value!=='string'||value.length>max||key==='year'&&value&&!/^\d{4}$/.test(value))return {error:'Sprawdź szczegóły realizacji.',status:400};
  if(value.trim())details[key]=value.trim();
 }
 if(b.points!==undefined){
  if(!Array.isArray(b.points)||b.points.length>24||b.points.some(p=>!p||!b.ids.includes(p.photo)||
   ![p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||typeof p.label!=='string'||!p.label.trim()||p.label.length>120))return {error:'Sprawdź punkty. Maksymalnie 24 na realizację.',status:400};
  details.points=b.points.map(({photo,x,y,label})=>({photo,x,y,label}));
 }
 if(b.compare){
  const {left,right,label}=b.compare;
  if(!b.ids.includes(left)||!b.ids.includes(right)||left===right||
    !['Przed i po','Projekt i realizacja','Otwarta i zamknięta','Światło włączone i wyłączone'].includes(label))return {error:'Wybierz dwa różne zdjęcia do porównania.',status:400};
  details.compare={left,right,label};
 }
 const removed=b.remove??[];
 if(!Array.isArray(removed)||removed.length>59||removed.some(id=>!Number.isSafeInteger(id)||b.ids.includes(id))||new Set(removed).size!==removed.length)return invalid;
 const rows=(await db.prepare('SELECT id,filename,alt,project,category FROM gallery_index WHERE archived_at IS NULL AND (id IN (SELECT value FROM json_each(?)) OR project=?)').bind(JSON.stringify(b.ids),b.id||'').all()).results;
 if(rows.length!==b.ids.length+removed.length||rows.some(r=>!(b.ids.includes(r.id)||removed.includes(r.id)&&r.project===b.id)||r.category!==b.category||sample(r.alt)||r.project&&r.project!==b.id))return invalid;
 const queries=[];
 let id=b.id;
 if(!id){
  const created=newProject(db,b.category,b.title.trim());
  id=created.id;queries.push(created.statement);
 }else if(typeof id!=='string'||!Number.isSafeInteger(b.revision))return invalid;
 else if(!await db.prepare('SELECT 1 FROM projects WHERE id=? AND revision=? AND '+activeProject).bind(id,b.revision).first())return conflict;
 // A stale edit violates NOT NULL and rolls back the entire D1 batch.
 queries.push(db.prepare('UPDATE projects SET title=?,details=?,published=?,revision=CASE WHEN revision=? AND category=? AND '+activeProject+' THEN revision+1 ELSE NULL END WHERE id=?').bind(b.title.trim(),JSON.stringify(details),Number(b.published),b.id?b.revision:1,b.category,id));
 queries.push(db.prepare('DELETE FROM project_photos WHERE project=?').bind(id));
 if(removed.length){
  // Keep the original project for restore. Never expose a detached draft as a standalone photo.
  const ids=JSON.stringify(removed);
  queries.push(db.prepare('INSERT INTO detached SELECT value,? FROM json_each(?)').bind(id,ids));
  queries.push(db.prepare('INSERT INTO photo_archive SELECT value,? FROM json_each(?)').bind(newPhotoArchiveToken(),ids));
  queries.push(db.prepare('DELETE FROM page_covers WHERE photo IN (SELECT value FROM json_each(?))').bind(ids));
 }
 const names=b.ids.map(key=>rows.find(r=>r.id===key).filename);
 queries.push(db.prepare('INSERT INTO project_photos(filename,project,position) SELECT (SELECT filename FROM gallery_index WHERE filename=value AND category=? AND archived_at IS NULL),?,key FROM json_each(?)').bind(b.category,id,JSON.stringify(names)));
 try{await db.batch(queries);return {ok:true,id}}catch(err){if(/constraint/i.test(err.message))return conflict;throw err}
}
