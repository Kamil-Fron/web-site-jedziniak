'use strict';
const form=document.querySelector('#login-form');
const password=form.elements.password;
const toggle=document.querySelector('#show-password');
const caps=document.querySelector('#caps-lock');
const message=document.querySelector('#login-status');
const submit=form.querySelector('[type=submit]');

function showPassword(visible){
 password.type=visible?'text':'password';
 toggle.textContent=visible?'Ukryj':'Pokaż';
 toggle.setAttribute('aria-label',toggle.textContent+' hasło');
}
toggle.hidden=false;
toggle.onclick=()=>showPassword(password.type==='password');
password.onkeydown=password.onkeyup=e=>{caps.hidden=!e.getModifierState('CapsLock')};
password.onblur=()=>{caps.hidden=true};
document.addEventListener('visibilitychange',()=>{if(document.hidden)showPassword(false)});

form.addEventListener('submit',async event=>{
 event.preventDefault();
 if(submit.disabled)return;
 showPassword(false);
 submit.disabled=true;
 message.textContent='Logowanie…';
 message.dataset.kind='';
 try{
  const response=await fetch('/api/login',{method:'POST',body:new URLSearchParams(new FormData(form)),credentials:'same-origin'});
  if(response.ok){location.replace('/admin/dashboard.html');return}
  message.dataset.kind='error';
  message.textContent=response.status===401?'Nieprawidłowy login lub hasło.':
   response.status===429?'Za dużo prób logowania. Spróbuj później.':'Logowanie nie powiodło się. Spróbuj ponownie.';
  if(response.status===401){password.focus();password.select()}
 }catch{
  message.dataset.kind='error';
  message.textContent='Brak połączenia. Spróbuj ponownie.';
 }finally{submit.disabled=false}
});
