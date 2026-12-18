// TEST V2 flags are independent of brand settings and never delete records.
export const demoSlugPrefix='demo-v2-';
export const visiblePhoto=(alias='')=>`COALESCE(${alias}slug,'') NOT LIKE '${demoSlugPrefix}%'`;
// Seeded inquiries are manual, explicitly labeled, and lack a real email address.
export const visibleLead=(a='i.')=>`NOT (
 ${a}notify_status='manual' AND (${a}email='' OR lower(${a}email) LIKE '%@example.invalid')
 AND (${a}name GLOB 'DEMO V2*' OR ${a}name GLOB 'DEMO ' || char(183) || ' *')
)`;
export async function readDemo(db){
 const row=await db.prepare("SELECT json_extract(config,'$.demoVisibility') AS value FROM site_settings WHERE id=1").first();
 const saved=row?.value?JSON.parse(row.value):{};
 return {revision:saved.revision||0,projects:saved.projects!==false,inquiries:saved.inquiries!==false};
}
export async function writeDemo(db,body){
 if(!Number.isSafeInteger(body?.revision)||body.revision<0||typeof body.projects!=='boolean'||typeof body.inquiries!=='boolean')return null;
 const next={revision:body.revision+1,projects:body.projects,inquiries:body.inquiries};
 const value=JSON.stringify(next);
 const row=await db.prepare(`INSERT INTO site_settings(id,revision,config)
  SELECT 1,0,json_object('demoVisibility',json(?)) WHERE ?=0 OR EXISTS(SELECT 1 FROM site_settings WHERE id=1)
  ON CONFLICT(id) DO UPDATE SET config=json_set(site_settings.config,'$.demoVisibility',json(?))
  WHERE COALESCE(json_extract(site_settings.config,'$.demoVisibility.revision'),0)=?
  RETURNING id`).bind(value,body.revision,value,body.revision).first();
 return row?next:false;
}
