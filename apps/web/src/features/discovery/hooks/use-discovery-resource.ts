'use client';
import { useEffect,useState } from 'react';
import { useRouter } from 'next/navigation';
import { auth,WebApiError } from '@/lib/api/web-api-client';

export function useDiscoveryResource<T>(loader:(key:string)=>Promise<T>,key:string,preview?:T){
  const router=useRouter(),[attempt,setAttempt]=useState(0),requestKey=key+':'+attempt;
  const [result,setResult]=useState<{key:string;data?:T;error?:unknown}|null>(null);
  useEffect(()=>{
    if(preview!==undefined)return;
    let active=true;
    async function load(){
      try{
        await auth.getAccount();
        if(!active)return;
        const data=await loader(key);
        if(active)setResult({key:requestKey,data});
      }catch(error){
        if(!active)return;
        if(error instanceof WebApiError&&error.status===401)router.replace('/sign-in');
        else setResult({key:requestKey,error});
      }
    }
    void load();
    return()=>{active=false;};
  },[loader,requestKey,router,key,preview]);
  const current=result?.key===requestKey?result:null;
  return {data:preview??current?.data,error:current?.error,loading:preview===undefined&&!current,reload:()=>setAttempt(n=>n+1)};
}
