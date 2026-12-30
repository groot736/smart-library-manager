import {books} from './catalog.js';
const $=id=>document.getElementById(id);
const shared=document.body.dataset.mode==='shared';
const key='unilib.reader.v2';
const reader=localStorage.getItem(key)||crypto.randomUUID().replaceAll('-','');
localStorage.setItem(key,reader);
let rows=[],shelf=false,busy=false,revision=0;
const time=()=>Math.floor(Date.now()/1000);

function local(action,book){
  const active=JSON.parse(localStorage.getItem('unilib.shelf.v2')||'[]').filter(r=>r.expires>time());
  const row=active.find(r=>r.book===book);
  if(action==='reserve' && !row && active.length<3)active.push({book,status:'held',expires:time()+300,taken:1});
  else if(action==='borrow' && row?.status==='held')Object.assign(row,{status:'loan',expires:time()+900});
  else if(action==='renew' && row?.status==='loan' && !row.renewed){row.renewed=1;row.expires+=900;}
  else if((action==='release'&&row?.status==='held')||(action==='return'&&row?.status==='loan'))active.splice(active.indexOf(row),1);
  else if(action!=='catalog')throw Error('Check the three-book limit or refresh your shelf.');
  if(action!=='catalog') localStorage.setItem('unilib.shelf.v2',JSON.stringify(active));
  return active;
}
async function update(action='catalog',book){
  if(busy)return;
  const id=++revision;
  const write=action!=='catalog';
  busy=write;
  $('books').inert=write;
  try {
    let data;
    if(shared){
      const headers={'X-Reader':reader,'Content-Type':'application/json'};
      const response=await fetch('/api/library/'+action,{headers,method:write?'POST':'GET',
        body:write?JSON.stringify({book}):undefined,signal:AbortSignal.timeout(9000)});
      data=await response.json();
      if(!response.ok)throw Error(data.error);
    }else data=local(action,book);
    if(id!==revision)return;
    const changed=JSON.stringify(data)!==JSON.stringify(rows);
    rows=data;
    if(write)$('notice').textContent=({reserve:'Reserved',release:'Released',borrow:'Borrowed',renew:'Renewed',return:'Returned'})[action]+' · '+books.find(b=>b.id===book).title;
    if(changed||!$('books').children.length||write)render();
  }catch(e){if(id===revision)$('notice').textContent=e.message;}
  finally{if(id===revision){busy=false;$('books').inert=false;}}
}
function render(){
  const terms=$('query').value.toLowerCase().trim().replace(/databases/g,'database').split(/\s+/);
  const owned=rows.filter(r=>r.status);
  const list=books.filter(b=>(!shelf||owned.some(r=>r.book===b.id))&&
    (!$('filter').value||b.branch===$('filter').value)&&
    terms.every(t=>[b.title,b.author,b.category,b.tags.join(' '),b.isbn].join(' ').toLowerCase().includes(t)));
  $('mine').textContent=shelf?'Full catalog':'My shelf ('+owned.length+')';
  $('mine').setAttribute('aria-pressed',String(shelf));
  $('count').textContent=list.length?(shelf?'My shelf':'Catalog')+' · '+list.length:shelf?'Your shelf is empty':'No matches';
  $('books').replaceChildren(...list.map(b=>{
    const a=document.createElement('article');
    a.className='card';
    a.style.setProperty('--cover',['#22574b','#ad4824','#39356b','#804164'][books.indexOf(b)%4]);
    a.innerHTML='<div class="book" aria-hidden="true"><span></span></div><div class="over"></div><h3></h3><p></p><small></small>';
    const write=(s,v)=>a.querySelector(s).textContent=v;
    write('span',b.title);write('h3',b.title);write('p',b.author);write('.over',b.category);
    const row=rows.find(r=>r.book===b.id);
    const count=b.availableCopies-(row?.taken||0);
    const due=row?.status?new Date(row.expires*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'';
    write('small',row?.status?(row.status==='held'?'Collect by ':'Return by ')+due:b.branch+' · '+count+' available');
    function action(type,label,disabled=false){
      const btn=document.createElement('button');
      btn.textContent=label;btn.disabled=disabled;
      btn.onclick=()=>update(type,b.id);
      a.append(btn);
    }
    if(row?.status==='held'){action('borrow','Borrow book');action('release','Release hold');}
    else if(row?.status==='loan'){action('return','Return book');action('renew',row.renewed?'Already renewed':'Renew +15 min',!!row.renewed);}
    else action('reserve',count?'Reserve book':'On loan',!count);
    return a;
  }));
}
$('mine').onclick=()=>{shelf=!shelf;$('query').value='';$('filter').value='';render();};
$('filter').onchange=$('query').oninput=render;
update();
setInterval(()=>{if(!document.hidden)update();},10000);
