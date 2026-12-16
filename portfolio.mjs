const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const basePath='/realizacje/';
export async function portfolio(env,url,head){
 const db=env.DB,path=url.pathname;
 const origin=env.STAGE_MODE==='production'?env.PUBLIC_ORIGIN:null;
 const publicSite=!!origin&&origin===url.origin&&origin.startsWith('https://');
 const root=publicSite?origin:url.origin;
 const send=(text,type,status=200)=>new Response(head?null:text,{status,headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'private, no-store',...(!publicSite&&{'X-Robots-Tag':'noindex, nofollow'})}});
 const missing=()=>send('Nie znaleziono realizacji.','text/plain',404);
 if(path==='/robots.txt')return send(publicSite?'User-agent: *\nDisallow: /admin/\nDisallow: /api/\nSitemap: '+root+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n','text/plain');
 if(path==='/sitemap.xml'){
  if(!publicSite)return missing();
  const {results}=await db.prepare("SELECT slug FROM projects WHERE published=1 AND EXISTS(SELECT 1 FROM project_photos WHERE project=projects.id) ORDER BY slug").all();
  return send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+results.map(x=>'<url><loc>'+escape(root+basePath+x.slug)+'</loc></url>').join('')+'</urlset>','application/xml');
 }
 const slug=path.slice(basePath.length);
 if(!/^[a-z0-9-]{1,100}$/.test(slug))return missing();
 const {results}=await db.prepare('SELECT id,title,details,alt,filename,category FROM public_photos WHERE slug=? AND published=1 ORDER BY position').bind(slug).all();
 if(!results.length)return missing();
 const p=results[0],d=JSON.parse(p.details),canonical=root+path;
 const title=(d.seoTitle||p.title)+' | VikiMeble · '+slug.slice(-6);
 const description=d.seoDescription||d.summary||d.description?.slice(0,160)||p.title+' — zdjęcia realizacji pracowni VikiMeble.';
 const images=results.map(x=>({'@type':'ImageObject',contentUrl:root+'/images/'+x.filename,caption:x.alt}));
 const graph={'@context':'https://schema.org','@graph':[
  {'@type':'LocalBusiness','@id':root+'/#firma',name:'VikiMeble',url:root+'/'},
  {'@type':'WebSite',url:root+'/',name:'VikiMeble',publisher:{'@id':root+'/#firma'}},
  {'@type':'WebPage',url:canonical,name:title,description,image:images},
  {'@type':'BreadcrumbList',itemListElement:[['VikiMeble','/'],['Realizacje','/galeria.html'],[p.title,path]].map(([name,href],i)=>({'@type':'ListItem',position:i+1,name,item:root+href}))}
 ]};
 return send(`<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${escape(canonical)}">
 <meta property="og:type" content="article"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}">
 <meta property="og:url" content="${escape(canonical)}"><meta property="og:image" content="${escape(images[0].contentUrl)}">
 <link rel="stylesheet" href="/css/styles.css"><link rel="stylesheet" href="/css/studio.css">
 <script type="application/ld+json">${JSON.stringify(graph).replaceAll('<','\\u003c')}</script>
 <body class="studio inside"><main class="wrap" style="padding-block:3rem;overflow-wrap:anywhere">
 <nav class="breadcrumb"><a href="/">VikiMeble</a> / <a href="/galeria.html">Realizacje</a> / ${escape(p.title)}</nav>
 <h1>${escape(p.title)}</h1>${[d.summary,d.description,d.materials].filter(Boolean).map(t=>'<p>'+escape(t)+'</p>').join('')}
 ${results.map((x,i)=>`<a href="/galeria.html?realizacja=${slug}&amp;foto=${x.id}"><img style="display:block;width:100%;height:auto;margin:2rem auto" src="/images/${x.filename}" alt="${escape(x.alt)}" ${i?'loading="lazy"':'fetchpriority="high"'}></a>`).join('')}
 <a class="cta" href="/galeria.html?realizacja=${slug}">Obejrzyj i zapytaj o podobną realizację</a></main></body></html>`,'text/html');
}
