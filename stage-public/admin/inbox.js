const list=document.querySelector('#stage-inbox-list'), state=document.querySelector('#stage-inbox-status');
document.querySelector('#stage-logout').onclick=async()=>{if((await fetch('/api/logout',{method:'POST'})).ok)location.assign('/login')};
async function refresh(){
  try{
    const r=await fetch('/api/admin/inbox');
    if(r.status===401){location.assign('/login');return}
    if(!r.ok)throw Error();
    const rows=await r.json(); list.replaceChildren();
    state.textContent=rows.length?'Ostatnie zgłoszenia: '+rows.length:'Brak zgłoszeń.';
    for(const x of rows){
      const li=document.createElement('li'), title=document.createElement('strong'), body=document.createElement('p'), b=document.createElement('button');
      title.textContent=x.name+' • '+x.email+' • '+x.created_at+' UTC';
      body.textContent=x.message; b.type='button'; b.className='btn'; b.textContent='Usuń zgłoszenie';
      b.onclick=async()=>{if(!confirm('Usunąć to zgłoszenie z panelu?'))return;
        try{const d=await fetch('/api/admin/inbox/'+x.id,{method:'DELETE'});if(!d.ok)throw Error();await refresh()}catch{state.textContent='Nie udało się usunąć zgłoszenia.'}
      };
      li.append(title,body,b);list.append(li);
    }
  }catch{state.textContent='Nie udało się pobrać zgłoszeń.'}
}
document.querySelector('#stage-inbox-refresh').onclick=refresh; refresh();