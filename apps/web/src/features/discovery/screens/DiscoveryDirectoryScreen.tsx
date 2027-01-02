'use client';
import { useRouter,useSearchParams } from 'next/navigation';
import { discoveryQuery } from '@senfonline/api-client';
import { discoveryCopy,courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { WebApiError } from '@/lib/api/web-api-client';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryError } from '../lib/discovery-errors';
import { DiscoveryWorkspace } from '../components/DiscoveryWorkspace';
import { DiscoveryFilters } from '../components/DiscoveryFilters';
import { CourseCard,TeacherCard } from '../components/DiscoveryCards';

async function loadDirectory(key:string){
  const [kind,canonical]=JSON.parse(key) as ['courses'|'teachers',string|null];
  if(canonical===null)throw new WebApiError(400);
  const p=new URLSearchParams(canonical.slice(1));
  return kind==='courses'?discovery.courses(p):discovery.teachers(p);
}
export function DiscoveryDirectoryScreen({kind}:{kind:'courses'|'teachers'}){
  const router=useRouter(),search=useSearchParams(),{locale,t}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
  const searchKey=search.toString();
  const path=kind==='courses'?'/explore-courses':'/find-teachers',params=new URLSearchParams(searchKey);
  params.set('locale',locale);
  // Reject malformed URL filters before requesting discovery data.
  const canonical=discoveryQuery(kind,params),key=JSON.stringify([kind,canonical]);
  const {data,error,loading,reload}=useDiscoveryResource(loadDirectory,key);
  const effective=canonical?new URLSearchParams(canonical.slice(1)):params;
  const offset=Number(effective.get('offset')??'0'),limit=Number(effective.get('limit')??'25');
  function navigate(next:URLSearchParams){
    next.delete('locale');const query=next.toString();router.push(path+(query?'?'+query:''));
  }
  function paginate(nextOffset:number){const next=new URLSearchParams(effective);next.set('offset',String(nextOffset));navigate(next);}
  return <DiscoveryWorkspace active={kind} title={c[kind]} description={kind==='courses'?c.courseIntro:c.teacherIntro}>
    {loading&&<p className="panel" role="status">{t.checking}</p>}
    {error!==undefined&&<div className="panel" role="alert"><p className="error">{discoveryError(error,c,t)}</p><div className="discovery-actions">
      <button className="secondary" onClick={reload}>{t.retry}</button><button className="secondary" onClick={()=>router.push(path)}>{c.clear}</button>
    </div></div>}
    {data&&<>
      <DiscoveryFilters key={key} kind={kind} params={effective} onApply={navigate} onClear={()=>router.push(path)}/>
      <div className="discovery-results"><h2>{c.results}</h2><span>{new Intl.NumberFormat(locale).format(data.items.length)} / {cc.page} {new Intl.NumberFormat(locale).format(Math.floor(offset/limit)+1)}</span></div>
      {data.items.length===0?<section className="panel discovery-empty"><h2>{c.noResults}</h2><button className="secondary" onClick={()=>router.push(path)}>{c.clear}</button></section>:
        <div className="discovery-grid">{data.items.map(item=>'teacherName' in item?<CourseCard key={item.id} course={item}/>:<TeacherCard key={item.id} teacher={item}/>)}</div>}
      <nav className="discovery-pagination" aria-label={cc.page}><button className="secondary" disabled={offset===0} onClick={()=>paginate(Math.max(0,offset-limit))}>{cc.previous}</button>
        <button className="secondary" disabled={data.nextOffset===null||data.nextOffset<=offset} onClick={()=>{if(data.nextOffset!==null)paginate(data.nextOffset);}}>{cc.next}</button></nav>
    </>}
  </DiscoveryWorkspace>;
}
