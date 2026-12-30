const $ = id => document.getElementById(id);

import {books} from './catalog.js';
const picks=new Set(JSON.parse(localStorage.getItem('unilib.demo')||'[]'));
let shelf=false;
function render(){
  const query=$('query').value.toLowerCase().trim().replace(/databases/g,'database');
  const list=books.filter(b=>(!shelf||picks.has(b.id)) &&
    (!$('filter').value || b.branch===$('filter').value) &&
    [b.title,b.author,b.category,b.tags.join(' '),b.isbn].join(' ').toLowerCase().includes(query));
  $('mine').textContent = shelf?'Full catalog':'My shelf ('+picks.size+')';
  $('mine').setAttribute('aria-pressed',String(shelf));
  $('count').textContent = list.length?(shelf?'On your shelf':'Available titles'):'No titles here yet';
  $('books').replaceChildren(...list.map(b=>{
    const a=document.createElement('article');
    a.className='card';
    a.style.setProperty('--cover',['#22574b','#ad4824','#39356b','#804164'][books.indexOf(b)%4]);
    a.innerHTML='<div class="book" aria-hidden="true"><span></span></div><div class="over"></div><h3></h3><p></p><small></small><button></button>';
    const held=picks.has(b.id);
    const write=(s,v)=>a.querySelector(s).textContent=v;
    write('span',b.title); write('h3',b.title);write('p',b.author);write('.over',b.category);
    write('small',b.branch+' · '+(b.availableCopies-Number(held))+' available');
    const btn=a.querySelector('button');
    btn.textContent=held?'Release hold':'Reserve book';
    btn.setAttribute('aria-pressed',String(held));
    btn.onclick=()=>{
      if(!held && picks.size>=3){ $('notice').textContent='Release a hold before reserving another.'; return; }
      if(held)picks.delete(b.id);else picks.add(b.id);
      localStorage.setItem('unilib.demo',JSON.stringify([...picks]));
      $('notice').textContent=(held?'Released · ':'Reserved · ')+b.title;
      render();
    };
    return a;
  }));
}
$('mine').onclick=()=>{shelf=!shelf;render()};
$('filter').onchange=$('query').oninput=render;
render();

