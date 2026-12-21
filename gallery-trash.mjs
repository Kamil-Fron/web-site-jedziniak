const validInt=x=>Number.isSafeInteger(x)&&x>0;
const error=(message,status)=>({error:message,status});
const gone=()=>error('Pozycja nie jest już w koszu lub zmieniła się. Odśwież listę.',409);
const external=()=>error('Trwałe usuwanie dla osobnego magazynu zdjęć nie jest skonfigurowane.',409);
export const archiveDateSql=column=>`CASE WHEN ${column}>=100000000000000 THEN (${column}/1000000)*1000 ELSE ${column} END`;
export const archiveDate=token=>token>=100000000000000?Math.floor(token/1000000)*1000:token;
export function newPhotoArchiveToken(now=Date.now()){
 return Math.floor(now/1000)*1000000+crypto.getRandomValues(new Uint32Array(1))[0]%1000000;
}
const why={
 project:'Zdjęcie nadal należy do realizacji lub jest powiązane z inną realizacją.',
 split:'W koszu są też zdjęcia usunięte wcześniej z tej realizacji. Rozlicz je osobno.',
 cover:'Zdjęcie jest wybrane jako okładka. Najpierw zmień okładkę.',
 design:'Zdjęcie jest używane w pierwszym ekranie lub sekcji materiałów.',
 draft:'Zdjęcie jest zapisane w szkicu publikacji.',
 inquiry:'Zdjęcie jest zapisane jako inspiracja w zgłoszeniu.',
 details:'Zdjęcie jest używane w porównaniu lub detalu innej realizacji.',
 review:'Opinia nadal wskazuje tę realizację.',
};
// Treat corrupt JSON as an error (the worker reports failure; D1 rolls back).
const photoBlock=(project)=>`CASE
 WHEN ${project?"EXISTS(SELECT 1 FROM photo_archive a WHERE a.photo=f.id) OR EXISTS(SELECT 1 FROM detached d WHERE d.photo=f.id)":"EXISTS(SELECT 1 FROM project_photos pp WHERE pp.filename=f.filename)"} THEN '${project?'split':'project'}'
 WHEN EXISTS(SELECT 1 FROM page_covers c WHERE c.photo=f.id) THEN 'cover'
 WHEN EXISTS(SELECT 1 FROM site_settings s WHERE json_extract(s.config,'$.materials.id')=f.id OR EXISTS(SELECT 1 FROM json_each(s.config,'$.hero.slides') h WHERE json_extract(h.value,'$.id')=f.id)) THEN 'design'
 WHEN EXISTS(SELECT 1 FROM post_drafts p,json_each(p.ids) i WHERE i.value=f.id) THEN 'draft'
 WHEN EXISTS(SELECT 1 FROM lead_context l,json_each(l.inspirations) i WHERE json_extract(i.value,'$.id')=f.id) THEN 'inquiry'
 WHEN EXISTS(SELECT 1 FROM projects p WHERE ${project?'p.id<>(SELECT id FROM target) AND ':''}(json_extract(p.details,'$.compare.left')=f.id OR json_extract(p.details,'$.compare.right')=f.id
  OR EXISTS(SELECT 1 FROM json_each(p.details,'$.points') i WHERE json_extract(i.value,'$.photo')=f.id))) THEN 'details'
 END`;

export function trashTarget(b){
 if(!b||!validInt(b.token))return null;
 if(b.kind==='project'&&typeof b.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(b.id))return {kind:b.kind,id:b.id,token:b.token};
 if(b.kind==='photo'&&validInt(b.id))return {kind:b.kind,id:b.id,token:b.token};
 return null;
}
function plan(db,input,policy){
 const project=input.kind==='project';
 const args=[input.id,input.token];
 const filter=policy?` AND archived_at>=? AND archived_at<=? AND EXISTS(SELECT 1 FROM site_settings WHERE id=1 AND json_extract(config,'$.trashRetention.token')=? AND json_extract(config,'$.trashRetention.enabled')=1)`:'';
 if(policy)args.push(policy.since,policy.cutoff,policy.token);
 const shape=project?
  `SELECT p.id,p.slug,json_extract(p.details,'$._archive.at') AS archived_at FROM projects p WHERE p.id=? AND p.revision=? AND p.published=0 AND json_type(p.details,'$._archive.at') IN ('integer','real') AND json_extract(p.details,'$._archive.at')>0`:
  `SELECT a.photo AS id,${archiveDateSql('a.archived_at')} AS archived_at FROM photo_archive a WHERE a.photo=? AND a.archived_at=?`;
 const rows=project?'project_photos m JOIN photos f ON f.filename=m.filename JOIN target ON m.project=target.id':'photos f JOIN target ON target.id=f.id';
 const projectBlock=project?`
  UNION ALL SELECT 'split' WHERE EXISTS(SELECT 1 FROM detached d JOIN target ON d.project=target.id)
  UNION ALL SELECT 'review' WHERE EXISTS(SELECT 1 FROM review_info r JOIN target ON r.project_slug=target.slug)`:'';
 const cte=`WITH candidate AS MATERIALIZED (${shape}), target AS MATERIALIZED (SELECT * FROM candidate WHERE 1=1${filter}),
 images AS MATERIALIZED (SELECT f.id,f.filename,${photoBlock(project)} AS reason FROM ${rows}),
 blockers AS MATERIALIZED (SELECT reason FROM images WHERE reason IS NOT NULL${projectBlock}),
 eligible AS MATERIALIZED (SELECT id,filename FROM images WHERE NOT EXISTS(SELECT 1 FROM blockers))`;
 return sql=>db.prepare(cte+' '+sql).bind(...args);
}

export async function inspectTrash(db,env,input,policy){
 if(env.MEDIA)return external();
 const sql=plan(db,input,policy);
 const row=await sql("SELECT (SELECT count(*) FROM target) AS present,(SELECT count(*) FROM images) AS photos,(SELECT json_group_array(reason) FROM (SELECT DISTINCT reason FROM blockers)) AS blockers").first();
 if(!row.present)return gone();
 return {photos:row.photos,blockers:JSON.parse(row.blockers).map(key=>why[key])};
}

export async function purgeTrash(db,env,input,policy){
 const before=await inspectTrash(db,env,input,policy);
 if(before.error)return before;
 if(before.blockers.length)return error(before.blockers.join(' '),409);
 const sql=plan(db,input,policy);
 const operations=[sql('DELETE FROM photo_bytes WHERE filename IN (SELECT filename FROM eligible)')];
 // Detached earlier, individually trashed photos may be purged individually. Project purge never touches them.
 if(input.kind==='photo')operations.push(sql('DELETE FROM detached WHERE photo IN (SELECT id FROM eligible)'));
 operations.push(sql('DELETE FROM photos WHERE id IN (SELECT id FROM eligible) RETURNING id'));
 if(input.kind==='project')operations.push(sql(`DELETE FROM projects WHERE id IN (SELECT id FROM target)
  AND NOT EXISTS(SELECT 1 FROM blockers) AND NOT EXISTS(SELECT 1 FROM project_photos m WHERE m.project=projects.id) RETURNING id`));
 const result=await db.batch(operations);
 const photos=result[input.kind==='photo'?2:1].results.length;
 if(!result.at(-1).results.length)return gone();
 return {ok:true,photos};
}

const DAY=86400000;
export const trashCron='17 3 * * *';
export const trashAutomationReady=env=>!env.MEDIA&&env.STAGE_MODE==='production'&&env.VIKI_TRASH_CRON_ENABLED==='true';
const defaultRetention={enabled:false,days:30,since:null,token:''};
export async function readTrashRetention(db){
 const row=await db.prepare("SELECT json_extract(config,'$.trashRetention') AS value FROM site_settings WHERE id=1").first();
 if(!row?.value)return {...defaultRetention};
 const value=JSON.parse(row.value);
 if(typeof value.enabled!=='boolean'||!Number.isSafeInteger(value.days)||value.days<7||value.days>365||!validInt(value.since)||typeof value.token!=='string')throw Error('Nieprawidłowa polityka kosza');
 return value;
}
export async function saveTrashRetention(db,b,now=Date.now()){
 if(!b||typeof b.enabled!=='boolean'||!Number.isSafeInteger(b.days)||b.days<7||b.days>365||typeof b.token!=='string'||b.token.length>36)return error('Ustaw okres od 7 do 365 dni.',400);
 const saved=await readTrashRetention(db);
 if(saved.token!==b.token)return error('Ustawienia zmieniono w innym oknie. Wczytaj ponownie.',409);
 if(saved.enabled===b.enabled&&saved.days===b.days)return saved;
 // Packed photo markers have second precision. The next UTC second is a conservative boundary.
 const value={enabled:b.enabled,days:b.days,since:(Math.floor(now/1000)+1)*1000,token:crypto.randomUUID()};
 const row=await db.prepare(`INSERT INTO site_settings(id,revision,config)
  SELECT 1,0,json_object('trashRetention',json(?)) WHERE ?='' OR EXISTS(SELECT 1 FROM site_settings WHERE id=1)
  ON CONFLICT(id) DO UPDATE SET config=json_set(site_settings.config,'$.trashRetention',json(?))
  WHERE coalesce(json_extract(site_settings.config,'$.trashRetention.token'),'')=? RETURNING id`).bind(JSON.stringify(value),b.token,JSON.stringify(value),b.token).first();
 return row?value:error('Ustawienia zmieniono w innym oknie. Wczytaj ponownie.',409);
}
export async function runTrashRetention(db,env,{now=Date.now(),dryRun=true}={}){
 const summary={dryRun,scanned:0,eligible:0,blocked:0,removed:0,more:false};
 if(env.MEDIA||!dryRun&&!trashAutomationReady(env))return summary;
 const preference=await readTrashRetention(db);
 if(!preference.enabled)return summary;
 const policy={since:preference.since,cutoff:now-preference.days*DAY,token:preference.token};
 if(policy.cutoff<policy.since)return summary;
 const candidates=(await db.prepare(`WITH marked AS (
   SELECT 'project' AS kind,id,revision AS token,json_extract(details,'$._archive.at') AS age FROM projects WHERE published=0
   UNION ALL SELECT 'photo',photo,archived_at,${archiveDateSql('archived_at')} FROM photo_archive
  ) SELECT kind,id,token FROM marked WHERE age>=? AND age<=? ORDER BY age,kind,id LIMIT 41`).bind(policy.since,policy.cutoff).all()).results;
 summary.more=candidates.length>40;
 for(const target of candidates.slice(0,40)){
  summary.scanned++;
  const result=await inspectTrash(db,env,target,policy);
  if(result.error||result.blockers.length){summary.blocked++;continue}
  summary.eligible++;
  if(!dryRun){
   const outcome=await purgeTrash(db,env,target,policy);
   if(outcome.ok)summary.removed++;else summary.blocked++;
   if(summary.removed===8){summary.more=true;break}
  }
 }
 return summary;
}
