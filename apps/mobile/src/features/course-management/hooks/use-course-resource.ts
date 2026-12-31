import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { auth } from '@/lib/api/native-api-client';
import { NativeAuthError } from '@senfonline/api-client';

export function useCourseResource<T>(loader:()=>Promise<T>) {
  const router=useRouter();
  const generation=useRef(0), [data,setData]=useState<T|undefined>(undefined);
  const [loading,setLoading]=useState(true),[error,setError]=useState<unknown>(undefined);
  const refresh=useCallback(async()=>{
    const current=++generation.current;
    setData(undefined);setError(undefined);setLoading(true);
    try {
      if (!auth.coursesEnabled) throw new NativeAuthError(503);
      if (!auth.hasSession) {router.replace('/sign-in');return;}
      const result=await loader();
      if (generation.current===current) setData(result);
    } catch(e) {
      if (generation.current!==current) return;
      if (!auth.hasSession) router.replace('/sign-in');
      else setError(e);
    } finally {if(generation.current===current)setLoading(false);}
  },[loader,router]);
  useFocusEffect(useCallback(()=>{
    void refresh();
    return ()=>{generation.current++;};
  },[refresh]));
  return {data,loading,error,reload:refresh,replace:setData,generation};
}
