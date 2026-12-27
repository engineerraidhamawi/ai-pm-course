'use client'
import {useState} from 'react'
import {InstructorDashboard} from '@/components/course/instructor-dashboard'
export default function Welcome(){
 const [mode,set]=useState('login'),[status,say]=useState(''),[busy,wait]=useState(false)
 const admin=['invite','reset','revoke'].includes(mode)
 const names:Record<string,string>={login:'Log in',activate:'Activate account',invite:'Approve student',reset:'Reset access',revoke:'Revoke access',dashboard:'Instructor dashboard'}
 function change(next:string){say('');set(next)}
 if(mode==='dashboard')return <InstructorDashboard onBack={()=>change('login')}/>
 return <main className="min-h-screen bg-slate-950 text-slate-900 px-4 py-10">
 <section className="max-w-md mx-auto p-6 rounded-2xl bg-white space-y-4">
 <a href="https://hamawi.org" className="text-sm text-teal-800">Dr. Hamawi · AI-PMP</a>
 <h1 className="text-2xl font-bold">{names[mode]}</h1>
 <p className="text-sm">{admin?'Verify the student’s identity and email before issuing access. Send codes privately to the verified address only.':'Existing learners keep their progress. First visit here? Request a code using your original course email.'}</p>
 <form className="grid gap-3" key={mode} onSubmit={async e=>{
   e.preventDefault()
   if(busy)return
   const form=new FormData(e.currentTarget)
   if(['reset','revoke'].includes(mode)&&!confirm(names[mode]+' for '+form.get('email')+'? Current access will end immediately.'))return
   const key=form.get('key');form.delete('key')
   wait(true);say('')
   try{
    const r=await fetch('/api/access',{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify({...Object.fromEntries(form),action:mode})})
    if(!r.ok){say(r.status===409?'Account already provisioned. Verify identity before resetting.':r.status===503?'Preview only. Accounts are offline.':'Access unavailable. Check your details or contact the administrator.');return}
    if(!admin){location.replace('/');return}
    const data=await r.json()
    say(data.code?'Single-use code · expires in 24 hours: '+data.code:'Access revoked')
   }catch{say('Request failed. Please retry.')}finally{wait(false)}
 }}>
 <label>Email<input type="email" className="block border p-2 rounded w-full" required name="email"/></label>
 {admin&&mode!=='revoke'&&<label>Student name<input className="block border p-2 rounded w-full" name="name" required/></label>}
 {mode==='activate'&&<label>Activation code<input className="block border p-2 rounded w-full" name="code" required/></label>}
 <label>{admin?'Instructor key':mode==='activate'?'New password (12–128 characters)':'Password'}<input type="password" className="block border p-2 rounded w-full" name={admin?'key':'password'} required minLength={12} autoComplete={mode==='activate'?'new-password':'current-password'}/></label>
 <button disabled={busy} className="bg-teal-800 text-white rounded p-2">{busy?'…':names[mode]}</button>
 </form>
 <p role="status" className="break-all text-sm">{status}</p>
 <div className="flex gap-4 text-sm text-teal-800"><button disabled={busy} onClick={()=>change(mode==='login'?'activate':'login')}>{mode==='login'?names.activate:names.login}</button>
 <a href="mailto:engineer.raid.hamawi@gmail.com?subject=AI-PMP%20activation">Request access ↗</a></div>
 <details><summary>Instructor tools</summary><div className="grid gap-2 mt-2">{['invite','reset','revoke','dashboard'].map(m=><button key={m} disabled={busy} onClick={()=>change(m)}>{names[m]}</button>)}</div></details>
 </section></main>
}