(async()=>{
 const q=s=>document.querySelector(s),url=location.origin+'/wizytowka.html';
 const add=(text,href,parent=q('.v-card nav'))=>{
  const a=document.createElement('a');a.textContent=text;a.href=href;parent.append(a);return a;
 };
 try{
  const r=await fetch('/api/site-settings');if(!r.ok)throw Error();
  const s=await r.json();
  q('h1').textContent=s.companyName;
  q('#contact-name').textContent=s.contactName+' · '+s.location;
  const tel=s.phone.replace(/[^+0-9]/g,'');
  if(tel||s.email)q('#card-inquiry')?.remove();
  if(tel)add(s.phone,'tel:'+tel);
  if(s.email)add(s.email,'mailto:'+encodeURIComponent(s.email));
  if(s.googleMapsUrl)add('Mapa',s.googleMapsUrl);
  if(s.facebookUrl)add('Facebook',s.facebookUrl);
  const esc=x=>x.replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
  const v=['BEGIN:VCARD','VERSION:3.0','FN:'+esc(s.contactName),'N:;'+esc(s.contactName)+';;;','ORG:'+esc(s.companyName),tel&&'TEL:'+tel,s.email&&'EMAIL:'+esc(s.email),'URL:'+location.origin+'/','END:VCARD'].filter(Boolean).join('\r\n')+'\r\n';
  add('Zapisz kontakt',URL.createObjectURL(new Blob([v],{type:'text/vcard;charset=utf-8'}))).download='VikiMeble.vcf';
  const print=document.createElement('button'),copy=document.createElement('button');
  print.textContent='Drukuj lub zapisz PDF';print.onclick=()=>window.print();
  copy.textContent='Kopiuj wiadomość';copy.onclick=async()=>{
   const text='Polecam pracownię '+s.companyName+'. Zobacz realizacje i kontakt '+url;
   try{await navigator.clipboard.writeText(text);q('[role=status]').textContent='Wiadomość skopiowana.'}catch{prompt('Skopiuj wiadomość',text)}
  };
  print.className=copy.className='secondary';q('#recommend').after(copy,print);
  q('#recommend').hidden=false;
  q('#recommend').onclick=async()=>{
   try{if(navigator.share)return await navigator.share({title:s.companyName,url})}catch(e){if(e.name==='AbortError')return}
   try{await navigator.clipboard.writeText(url);q('[role=status]').textContent='Link skopiowany.'}catch{prompt('Skopiuj adres',url)}
  };
  const code=qrcode(0,'M');code.addData(url);code.make();
  q('#qr').insertAdjacentHTML('afterbegin',code.createSvgTag(5));
  q('#qr svg').setAttribute('aria-hidden','true');
  q('[role=status]').textContent='';
  const photos=await fetch('/api/gallery');if(!photos.ok)throw Error();
  const list=(await photos.json()).filter(x=>x.project?.position===0);
  for(const a of list.sort((a,b)=>Number(!!b.project.featured)-Number(!!a.project.featured)).slice(0,3)){
   const link=add(a.project.title,'/galeria.html?realizacja='+a.project.slug,q('.studio-photos'));
   const im=new Image();im.src=a.src+'?size=small';im.alt='';im.loading='lazy';im.decoding='async';link.prepend(im);
  }
 }catch{
  q('#card-status').textContent='Nie udało się pobrać wszystkich danych.';
  const retry=document.createElement('button');retry.className='secondary';retry.textContent='Spróbuj ponownie';
  retry.onclick=()=>location.reload();q('#card-status').after(retry);
 }
})();
