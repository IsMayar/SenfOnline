'use client';
import { useEffect,useState } from 'react';
import { useRouter } from 'next/navigation';
import { auth,AuthError } from '@/features/auth/api/web-auth-client';

export function useCourseResource<T>(role:'ADMIN'|'TEACHER',loader:()=>Promise<T>,key:string) {
  const router=useRouter();
  const [attempt,setAttempt]=useState(0);
  const requestKey=key+':'+attempt;
  const [result,setResult]=useState<{key:string;data?:T;error?:unknown}|null>(null);
  useEffect(()=>{
    let active=true;
    async function load(){
      try {
        const account=await auth.getAccount();
        if(!active)return;
        if(!account.roles.includes(role))throw new AuthError(403);
        const data=await loader();
        if(active)setResult({key:requestKey,data});
      } catch(error) {
        if(!active)return;
        if(error instanceof AuthError&&error.status===401)router.replace(role==='ADMIN'?'/admin/sign-in':'/sign-in');
        else setResult({key:requestKey,error});
      }
    }
    void load();
    return()=>{active=false;};
  },[role,loader,requestKey,router]);
  const current=result?.key===requestKey?result:null;
  return {data:current?.data,error:current?.error,loading:!current,reload:()=>setAttempt(n=>n+1),
    replace:(data:T)=>setResult({key:requestKey,data})};
}
