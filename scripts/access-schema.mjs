import {PrismaClient} from '@prisma/client'
import {readFileSync} from 'node:fs'
const test=process.env.INTAKE_DEV==='1' && new URL(process.env.DATABASE_URL).hostname==='127.0.0.1' && new URL(process.env.DATABASE_URL).pathname==='/intake_test'
if(test||process.env.VERCEL_ENV==='production'){
  if(!test && (process.env.INSTRUCTOR_KEY?.length||0)<24)throw Error('Configure the private instructor credential before promotion')
  const db=new PrismaClient()
  try {
    const sql=readFileSync('prisma/access.sql','utf8')
    await db.$transaction(async tx=>{
      await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '5s'")
      await tx.$queryRawUnsafe('SELECT id, email FROM "Student" LIMIT 0')
      await tx.$executeRawUnsafe(sql)
      await tx.$queryRawUnsafe('SELECT "studentId", invite, "inviteUntil", "passwordHash", "sessionDigest", "sessionUntil", failures, "lockedUntil" FROM "AcademyAccess" LIMIT 0')
    })
    console.log('Access schema verified')
  }catch{throw Error('Could not verify access schema')}finally{await db.$disconnect()}
}