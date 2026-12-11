const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const secret = 'test-only-secret-with-more-than-32-characters';
// In-memory test double for Prisma: HTTP, validation, JWT, bcrypt and RBAC are real.
function fakePrisma() {
  const users = [], courts = [];
  let uid = 0, cid = 0;
  const select = (row, s) => !row ? null : !s ? {...row} : Object.fromEntries(Object.keys(s).filter(k => s[k]).map(k => [k,row[k]]));
  const find = (rows, where) => rows.find(r => Object.entries(where).every(([k,v])=>r[k]===v));
  const missing = () => { throw Object.assign(new Error('not found'),{code:'P2025'}); };
  return { users, user: {
    async findUnique({where,select:s}) {return select(find(users,where),s);},
    async create({data,select:s}) {if(find(users,{email:data.email})) throw Object.assign(new Error('duplicate'),{code:'P2002'}); const r={id:++uid,createdAt:new Date(),...data};users.push(r);return select(r,s);}
  }, court: {
    async findMany(){return courts.map(r=>({...r}));},
    async findUnique({where}){return select(find(courts,where));},
    async create({data}){const r={id:++cid,description:null,isActive:true,createdAt:new Date(),updatedAt:new Date(),...data};courts.push(r);return {...r};},
    async update({where,data}){const r=find(courts,where);if(!r)missing();Object.assign(r,data,{updatedAt:new Date()});return {...r};},
    async delete({where}){const r=find(courts,where);if(!r)missing();courts.splice(courts.indexOf(r),1);return {...r};}
  }};
}
test('SportApp HTTP integration (Prisma test double)',async t=>{
  const prisma=fakePrisma();
  const adminEmail='admin@example.com',password='Testing123!';
  await prisma.user.create({data:{name:'Admin',email:adminEmail,password:await bcrypt.hash(password,4),role:'admin'}});
  const server=createApp({prisma,secret}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base=`http://127.0.0.1:${server.address().port}/api`;
  async function req(method,path,status,body,token){
    const res=await fetch(base+path,{method,headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const json=await res.json();assert.equal(res.status,status,JSON.stringify(json));assert.equal(json.success,status<400);return json.data;
  }
  const user={name:'User',email:'user@example.com',password};
  const court={name:'Futsal A',sportType:'Futsal',location:'Banyuwangi',pricePerHour:100000};
  let userToken,adminToken,id;
  await t.test('health',()=>req('GET','',200));
  await t.test('register, password hash and safe response',async()=>{const r=await req('POST','/auth/register',201,user);assert.equal(r.role,'user');assert.equal(r.password,undefined);assert.notEqual(prisma.users[1].password,password);assert(await bcrypt.compare(password,prisma.users[1].password));});
  await t.test('duplicate email',()=>req('POST','/auth/register',409,{...user,email:'USER@example.com'}));
  await t.test('reject privilege escalation',()=>req('POST','/auth/register',400,{...user,role:'admin'}));
  await t.test('reject short password',()=>req('POST','/auth/register',400,{...user,password:'abc'}));
  await t.test('wrong password',()=>req('POST','/auth/login',401,{email:user.email,password:'wrong'}));
  await t.test('login user and admin',async()=>{const u=await req('POST','/auth/login',200,{email:user.email,password});const a=await req('POST','/auth/login',200,{email:adminEmail,password});userToken=u.token;adminToken=a.token;assert.equal(a.user.role,'admin');assert.equal(u.user.password,undefined);});
  await t.test('me',async()=>assert.equal((await req('GET','/auth/me',200,undefined,userToken)).email,user.email));
  await t.test('no token',()=>req('GET','/lapangan',401));
  await t.test('invalid token',()=>req('GET','/lapangan',401,undefined,'invalid'));
  await t.test('expired token',()=>req('GET','/lapangan',401,undefined,jwt.sign({role:'admin'},secret,{subject:'1',issuer:'sportapp-api',audience:'sportapp-client',expiresIn:-1})));
  await t.test('user cannot create',()=>req('POST','/lapangan',403,court,userToken));
  await t.test('invalid price',()=>req('POST','/lapangan',400,{...court,pricePerHour:-1},adminToken));
  await t.test('admin create',async()=>{id=(await req('POST','/lapangan',201,court,adminToken)).id;assert(id);});
  await t.test('shared list and detail',async()=>{assert((await req('GET','/lapangan',200,undefined,userToken)).some(c=>c.id===id));assert.equal((await req('GET',`/lapangan/${id}`,200,undefined,userToken)).name,court.name);});
  await t.test('user cannot edit or delete',async()=>{await req('PATCH',`/lapangan/${id}`,403,{pricePerHour:1},userToken);await req('DELETE',`/lapangan/${id}`,403,undefined,userToken);});
  await t.test('PUT validates mandatory fields',()=>req('PUT',`/lapangan/${id}`,400,{pricePerHour:120000},adminToken));
  await t.test('PUT and PATCH updates',async()=>{await req('PUT',`/lapangan/${id}`,200,{...court,pricePerHour:120000},adminToken);await req('PATCH',`/lapangan/${id}`,200,{pricePerHour:125000,isActive:false},adminToken);const r=await req('GET',`/lapangan/${id}`,200,undefined,userToken);assert.equal(r.pricePerHour,125000);assert.equal(r.isActive,false);});
  await t.test('invalid and absent id',async()=>{await req('GET','/lapangan/abc',400,undefined,userToken);await req('PATCH','/lapangan/999',404,{pricePerHour:100},adminToken);});
  await t.test('role change enforced immediately',async()=>{prisma.users[0].role='user';await req('DELETE',`/lapangan/${id}`,403,undefined,adminToken);prisma.users[0].role='admin';});
  await t.test('admin delete and missing detail',async()=>{await req('DELETE',`/lapangan/${id}`,200,undefined,adminToken);await req('GET',`/lapangan/${id}`,404,undefined,userToken);});
  await t.test('OpenAPI and Swagger page',async()=>{let r=await fetch(base+'/openapi.json');assert.equal(r.status,200);assert.equal((await r.json()).openapi,'3.0.3');r=await fetch(base+'/docs');assert.equal(r.status,200);assert.match(await r.text(),/SwaggerUIBundle/);});
});
