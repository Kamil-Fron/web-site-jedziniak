// Only the explicitly configured HTTPS origin can be indexed. No deployment logic.
export function publicSite(env,url){
 return env.STAGE_MODE==='production'&&url.protocol==='https:'&&env.PUBLIC_ORIGIN===url.origin&&
  !url.hostname.endsWith('.workers.dev')&&!['localhost','127.0.0.1'].includes(url.hostname)
}

const publicPage=/^\/(?:|(?:index|galeria|kuchnia|sypialnia|salon|lazienka|inne|wizytowka)\.html)$/
const adminPage=new Set(['/admin/dashboard.html','/admin/login.html','/login'])

export async function releasePage(response,url,env){
 const path=url.pathname
 const indexable=publicSite(env,url)&&publicPage.test(path)
 if(!response.ok||(!publicPage.test(path)&&!adminPage.has(path))||
    !response.headers.get('Content-Type')?.includes('text/html'))return response
 const headers=new Headers(response.headers)
 for(const name of ['Content-Length','Content-Encoding','ETag','Last-Modified'])headers.delete(name)
 if(indexable)headers.delete('X-Robots-Tag')
 else headers.set('X-Robots-Tag','noindex, nofollow')
 if(!response.body)return new Response(null,{status:response.status,headers})
 let html=await response.text()
 if(adminPage.has(path)){
  html=html.replace('Wersja testowa','Strona publiczna')
   .replace('Używaj tylko danych testowych.','Zmiany mogą być widoczne dla klientów.')
   .replace('W podglądzie używaj tylko opinii próbnych.','Publikuj tylko potwierdzone opinie za zgodą autora.')
   .replace('Zmiany dotyczą tylko tego podglądu.','Przed zapisem sprawdź wprowadzone dane.')
   .replace('Puste pole używa domyślnej strony testowej.','Przed publikacją potwierdź docelową stronę.')
 }else{
  if(indexable)html=html.replace('<meta name="robots" content="noindex,nofollow">','')
  html=html.replace(/<div class="stage-note" role="note">[^<]*<\/div>/,'')
   .replace(' W wersji testowej używaj tylko danych i zdjęć przykładowych.','')
   .replace('<title>Immersive Premium · ','<title>')
   .replace('<title>Album pracowni · ','<title>')
 }
 return new Response(html,{status:response.status,headers})
}
