import {createHash,randomBytes,timingSafeEqual,scrypt} from 'node:crypto'
import {NextRequest,NextResponse} from 'next/server'
import {db} from './db'

export const cookie='academy_session'
export const secret=()=>randomBytes(32).toString('base64url')
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex')
export function instructor(req:NextRequest){
  const key=process.env.INSTRUCTOR_KEY
  return !!key && key.length>=24 && timingSafeEqual(Buffer.from(digest('Bearer '+key)),Buffer.from(digest(req.headers.get('authorization')||'')))
}
export const deny=(status=403)=>NextResponse.json({error:'Access unavailable'},{status})
export async function current(req:NextRequest){
  const token=req.cookies.get(cookie)?.value
  if(!token)return null
  const session=await db.academyAccess.findFirst({where:{sessionDigest:digest(token),sessionUntil:{gt:new Date()}},select:{student:true}})
  return session?.student??null
}
export function derive(password:string,salt:string){
  return new Promise<string>((resolve,reject)=>scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024},(err,key)=>err?reject(err):resolve(key.toString('hex'))))
}