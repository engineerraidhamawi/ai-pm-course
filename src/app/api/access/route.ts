import {NextRequest,NextResponse} from 'next/server'
import {timingSafeEqual} from 'node:crypto'
import {db} from '@/lib/db'
import {current,cookie,secret,digest,instructor,deny,derive} from '@/lib/access'
export async function GET(req:NextRequest){
  const student=await current(req)
  return student?NextResponse.json({student}):deny(401)
}
export async function POST(req:NextRequest){
  const b=await req.json().catch(()=>null)
  if(b?.action==='logout'){
    const token=req.cookies.get(cookie)?.value
    if(token)await db.academyAccess.updateMany({where:{sessionDigest:digest(token)},data:{sessionDigest:null,sessionUntil:null}})
    const out=NextResponse.json({ok:true});out.cookies.delete(cookie);return out
  }
  const email=typeof b?.email==='string'?b.email.trim().toLowerCase():''
  if(!email||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return deny(400)
  if(['invite','revoke','reset'].includes(b.action)){
    if(!instructor(req))return deny()
    const name=typeof b.name==='string'?b.name.trim():''
    if(b.action==='revoke'){
      await db.academyAccess.deleteMany({where:{student:{email}}})
      return NextResponse.json({ok:true})
    }
    if(!name||name.length>120)return deny(400)
    const code=secret()
    const issued=await db.$transaction(async tx=>{
      const student=await tx.student.upsert({where:{email},create:{name,email},update:{}})
      const data={invite:digest(code),inviteUntil:new Date(Date.now()+86400000),passwordHash:null,sessionDigest:null,sessionUntil:null,failures:0,lockedUntil:null}
      if(b.action==='reset'){
        return (await tx.academyAccess.updateMany({where:{studentId:student.id},data})).count
      }
      return (await tx.academyAccess.createMany({data:[{studentId:student.id,...data}],skipDuplicates:true})).count
    })
    return issued?NextResponse.json({code}):deny(409)
  }
  if(!['activate','login'].includes(b.action)||typeof b.password!=='string'||b.password.length<12||b.password.length>128)return deny(400)
  const row=await db.academyAccess.findFirst({where:{student:{email}},include:{student:true}})
  if(!row||row.lockedUntil&&row.lockedUntil>new Date())return deny(401)
  const activation=b.action==='activate'
  if(activation&&(!row.invite||typeof b.code!=='string'||row.invite!==digest(b.code.trim())||!row.inviteUntil||row.inviteUntil<=new Date()))return deny(401)
  if(!activation&&!row.passwordHash)return deny(401)
  const salt=activation?secret():row.passwordHash!.split(':')[0]
  const hash=salt+':'+await derive(b.password,salt)
  if(!activation&&!timingSafeEqual(Buffer.from(hash),Buffer.from(row.passwordHash!))){
    await db.academyAccess.updateMany({where:{studentId:row.studentId,passwordHash:row.passwordHash,failures:row.failures},data:row.failures>=4?{failures:0,lockedUntil:new Date(Date.now()+900000)}:{failures:{increment:1}}})
    return deny(401)
  }
  const token=secret()
  const ok=await db.academyAccess.updateMany({where:{studentId:row.studentId,passwordHash:row.passwordHash,invite:row.invite,...(activation?{inviteUntil:{gt:new Date()}}:{}),OR:[{lockedUntil:null},{lockedUntil:{lte:new Date()}}]},data:{passwordHash:hash,invite:null,inviteUntil:null,sessionDigest:digest(token),sessionUntil:new Date(Date.now()+28800000),failures:0,lockedUntil:null}})
  if(!ok.count)return deny(401)
  const out=NextResponse.json({student:row.student})
  out.cookies.set(cookie,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:28800})
  return out
}