import {NextRequest,NextResponse} from 'next/server'
import {current,deny,instructor} from '@/lib/access'
export async function proxy(req:NextRequest){
  const p=req.nextUrl.pathname
  const next=()=>{const res=NextResponse.next();res.headers.set('Cache-Control','private, no-store');return res}
  if(p.startsWith('/_next/static/')||['/course-logo.png','/favicon.ico','/welcome'].includes(p))return next()
  const api=p.startsWith('/api/')
  if(process.env.VERCEL_ENV!=='production' && !(process.env.INTAKE_DEV==='1' && process.env.DATABASE_URL && new URL(process.env.DATABASE_URL).hostname==='127.0.0.1'))return api?deny(503):NextResponse.redirect(new URL('/welcome',req.url))
  if(!['GET','HEAD'].includes(req.method)&&req.headers.get('origin')!==req.nextUrl.protocol+'//'+req.headers.get('host'))return deny()
  if(p==='/api/access')return next()
  if(api){
    if(!['/api/students','/api/progress','/api/notes','/api/feedback','/api/dashboard'].includes(p))return deny()
    if(p==='/api/dashboard'||(p==='/api/students'&&['DELETE','PUT'].includes(req.method)))return instructor(req)?next():deny()
    if(p==='/api/feedback'&&req.method==='GET'&&instructor(req))return next()
  }
  if(!await current(req))return api?deny(401):NextResponse.redirect(new URL('/welcome',req.url))
  return next()
}