import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {setTimeout as pause} from 'node:timers/promises'
import {PrismaClient} from '@prisma/client'
import {randomUUID} from 'node:crypto'
assert.equal(new URL(process.env.DATABASE_URL).hostname,'127.0.0.1')
assert.equal(new URL(process.env.DATABASE_URL).pathname,'/intake_test')
const db=new PrismaClient(),origin='http://127.0.0.1:3321',key=randomUUID()
const app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','-H','127.0.0.1','-p','3321'],{stdio:'inherit',env:{...process.env,INSTRUCTOR_KEY:key}})
async function call(path,body,status,cookie='',admin=false,method=body?'POST':'GET'){
 const r=await fetch(origin+'/api/'+path,{method,headers:{origin,cookie,'content-type':'application/json',...(admin?{authorization:'Bearer '+key}:{})},body:JSON.stringify(body)})
 assert.equal(r.status,status,path+' returned '+r.status)
 return r
}
try{
 for(let i=0;i<80;i++){if(await fetch(origin+'/api/access').catch(()=>null))break;await pause(500)}
 const email='student@example.invalid',password=randomUUID(),name='Sample'
 const old=await db.student.create({data:{email,name}})
 await db.progress.create({data:{studentId:old.id,moduleId:'sample',percent:45}})
 for(let i=0;i<2;i++)execFileSync(process.execPath,['scripts/access-schema.mjs'],{stdio:'inherit'})
 assert.equal((await db.student.findUnique({where:{email}})).id,old.id)
 assert.equal((await db.progress.findFirst()).percent,45)
 const invite={action:'invite',email,name}
 assert.equal((await fetch(origin+'/pmp-test',{redirect:'manual'})).status,307)
 await call('students',{email,name},401)
 await call('access',invite,403)
 const code=(await (await call('access',invite,200,'',true)).json()).code
 await call('access',invite,409,'',true)
 const activation={action:'activate',email,password,code}
 await call('access',{...activation,code:'bad'},401)
 const r=await call('access',activation,200)
 assert.equal((await r.json()).student.id,old.id)
 const cookie=r.headers.get('set-cookie').split(';')[0]
 await call('access',activation,401)
 await call('dashboard',undefined,403,cookie)
 await call('students',{students:[{name,email}]},403,cookie,false,'PUT')
 await call('students?studentId='+old.id,undefined,403,cookie,false,'DELETE')
 await call('access',{...invite,action:'reset'},403,cookie)
 await call('access',{...invite,action:'revoke'},403,cookie)
 await call('notes',{studentId:old.id,moduleId:'sample',content:'test note'},200,cookie,false,'PUT')
 await call('notes?studentId='+old.id+'&moduleId=sample',undefined,200,cookie)
 await call('dashboard',undefined,200,'',true)
 await call('students',{email,name},403,cookie)
 await call('students?email=other@example.invalid',undefined,403,cookie)
 await call('feedback',undefined,403,cookie)
 await call('notes?studentId=other&moduleId=m',undefined,403,cookie)
 await call('progress',{studentId:'other',moduleId:'m'},403,cookie,false,'PUT')
 await call('progress?studentId='+old.id,undefined,200,cookie)
 assert.equal((await db.progress.findFirst()).percent,45)
 await call('access',{action:'logout'},200,cookie)
 await call('access',undefined,401,cookie)
 const login=await call('access',{action:'login',email,password},200)
 const fresh=login.headers.get('set-cookie').split(';')[0]
 await call('access',{action:'revoke',email},200,'',true)
 await call('access',undefined,401,fresh)
 assert.equal(await db.student.count(),1)
 console.log('Academy isolation tests passed')
}finally{app.kill();await db.$disconnect()}