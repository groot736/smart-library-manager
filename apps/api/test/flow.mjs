import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {once} from "node:events";
import {app} from "../dist/app.js";
import {prisma} from "../dist/lib/prisma.js";
import {ensureDemoData} from "../dist/services/bootstrap.service.js";
import {calculateFine} from "../dist/services/fine.service.js";

if (process.env.TEST_DATABASE !== "disposable" || !new URL(process.env.DATABASE_URL).pathname.endsWith("_test"))
  throw Error("Use a disposable *_test database and set TEST_DATABASE=disposable.");
const server = app.listen(0,"127.0.0.1");
await once(server,"listening");
async function call(path, token, body) {
  const response = await fetch("http://127.0.0.1:"+server.address().port+"/api/"+path,{
    method:body ? "POST":"GET",
    headers:{"Content-Type":"application/json",...(token ? {Authorization:"Bearer "+token}:{})},
    body:JSON.stringify(body)
  });
  return {status:response.status, data:await response.json()};
}
const ok = async (...args) => {
  const {status,data} = await call(...args);
  assert.ok(status>=200 && status<300,args[0]+" "+status+" "+data?.message);
  return data;
};
try {
  await ensureDemoData();
  const login = {email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD};
  const {token:staff} = await ok("auth/login",null,login);
  const account = ()=>({email:randomUUID()+"@example.invalid",name:"Reader",password:randomUUID()});
  assert.equal((await call("auth/register",null,{...account(),role:"ADMIN"})).status,400);
  assert.equal((await call("auth/oauth/mock",null,{})).status,404);
  const [a,b]=await Promise.all([1,2].map(async()=> (await ok("auth/register",null,account())).token));
  assert.equal((await call("users",a)).status,403);
  const book = await ok("books",staff,{title:"Concurrency",author:"Lab",description:"An isolated test title",isbn:randomUUID(),category:"Systems",availableCopies:1,totalCopies:1});
  const bookId=book.id, qty=async()=> (await ok("books/"+bookId)).availableCopies;
  assert.equal((await ok("books/"+bookId)).transactions, undefined);
  const holds=await Promise.all([1,2].map(()=>call("reservations",a,{bookId})));
  assert.deepEqual(holds.map(h=>h.status).sort(),[201,409]);
  const first=holds.find(h=>h.status===201).data,second=await ok("reservations",b,{bookId});
  const review=id=>"reservations/"+id+"/approve";
  assert.equal((await call(review(first.id),a,{})).status,403);
  assert.equal((await call(review(second.id),staff,{})).status,409);
  await ok(review(first.id),staff,{});
  assert.equal((await call("transactions/issue",b,{bookId})).status,409);
  const catalogBook=(await ok("books?q=Deep%20Learning%20with%20Python"))[0];
  await ok("transactions/issue",a,{bookId:catalogBook.id});
  await ensureDemoData();
  assert.equal((await ok("books/"+catalogBook.id)).availableCopies,catalogBook.availableCopies-1);
  const loan=await ok("transactions/issue",a,{bookId});
  assert.equal(await qty(),0);
  assert.equal((await ok("reservations/my",a))[0].status,"FULFILLED");
  assert.equal((await ok("reservations/my",b))[0].queuePosition,1);
  await ok("reservations/"+second.id+"/cancel",b,{});
  const renew="transactions/renew/"+loan.id;
  const renewal=await ok(renew,a,{});
  assert.equal(Date.parse(renewal.dueDate)-Date.parse(loan.dueDate),604800000);
  assert.equal((await call(renew,a,{})).status,409);
  await ensureDemoData();
  assert.equal(await qty(),0);
  const returns=await Promise.all([1,2].map(()=>call("transactions/return",a,{transactionId:loan.id})));
  assert.deepEqual(returns.map(r=>r.status).sort(),[200,409]);
  assert.equal(await qty(),1);
  const issues=await Promise.all([a,b].map(t=>call("transactions/issue",t,{bookId})));
  assert.deepEqual(issues.map(r=>r.status).sort(),[201,409]);
  assert.equal(await qty(),0);
  assert.ok(!JSON.stringify(await ok("transactions",staff)).includes("passwordHash"));
  assert.equal(calculateFine(new Date(0),new Date(3*86400000)),10);
  assert.ok((await ok("ai/smart-search",a,{query:"python"})).results.length);
  console.log("PASS registration, roles, FIFO, reservations, loan races, renewal, fine and search");
} finally {
  server.close();
  await prisma.$disconnect();
}
