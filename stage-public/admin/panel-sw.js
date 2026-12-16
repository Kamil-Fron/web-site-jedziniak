// No Cache Storage. Only navigation within the admin scope gets an offline page.
self.addEventListener('message',e=>{if(e.data==='update')e.waitUntil(self.skipWaiting())});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.mode!=='navigate'||!req.url.startsWith(self.registration.scope))return;
 e.respondWith(fetch(req).catch(()=>new Response(
  '<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Brak połączenia</title><body style="margin:10%;color:#214634;background:#f4f1ea"><h1>Brak połączenia</h1><p>Dane pracowni wymagają dostępu do sieci.</p><a href="/admin/dashboard.html">Spróbuj ponownie</a></body></html>',
  {status:503,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}})));
});
