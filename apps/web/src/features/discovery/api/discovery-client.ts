import { discoveryQuery, isDiscoveryId, type DiscoveryQueryKind, type DiscoveryPage, type DiscoveryCourseCard,
  type DiscoveryTeacherCard, type DiscoveryCourseDetail, type DiscoveryTeacherDetail, type CatalogEntry, type CoursePage } from '@senfonline/api-client';
import type { Locale } from '@senfonline/i18n';
import { api,WebApiError } from '@/lib/api/web-api-client';

const root='auth/web/me/discovery/',catalog='auth/web/me/catalog/categories';
function query(kind:DiscoveryQueryKind,params:URLSearchParams){
  const value=discoveryQuery(kind,params);
  if(value===null)throw new WebApiError(400);
  return value;
}
function detailPath(kind:'courses'|'teachers',id:string,locale:Locale){
  if(!isDiscoveryId(id))throw new WebApiError(400);
  return root+kind+'/'+id+query('detail',new URLSearchParams({locale}));
}
function staging<T extends {stagingOnly:true;publicVisible:false}>(value:T):T{
  if(value?.stagingOnly!==true||value.publicVisible!==false)throw new WebApiError(503);
  return value;
}
async function page<T>(value:Promise<DiscoveryPage<T>>){
  const result=staging(await value);
  if(!Array.isArray(result.items)||(result.nextOffset!==null&&(!Number.isInteger(result.nextOffset)||result.nextOffset<1||result.nextOffset>10000)))throw new WebApiError(503);
  return result;
}
async function taxonomy(path:string,locale:Locale){
  const entries:CatalogEntry[]=[];let offset:number|null=0;
  while(offset!==null){
    const result:CoursePage<CatalogEntry>=await api(path+'?'+new URLSearchParams({locale,limit:'100',offset:String(offset)}));
    if(!Array.isArray(result.items)||(result.nextOffset!==null&&(!Number.isInteger(result.nextOffset)||result.nextOffset<=offset||result.nextOffset>10000)))throw new WebApiError(503);
    entries.push(...result.items);offset=result.nextOffset;
  }
  return entries;
}
export const discovery={
  courses:(params:URLSearchParams)=>page(api<DiscoveryPage<DiscoveryCourseCard>>(root+'courses'+query('courses',params))),
  teachers:(params:URLSearchParams)=>page(api<DiscoveryPage<DiscoveryTeacherCard>>(root+'teachers'+query('teachers',params))),
  course:async(id:string,locale:Locale)=>staging(await api<DiscoveryCourseDetail>(detailPath('courses',id,locale))),
  teacher:async(id:string,locale:Locale)=>staging(await api<DiscoveryTeacherDetail>(detailPath('teachers',id,locale))),
  categories:(locale:Locale)=>taxonomy(catalog,locale),
  subjects:(category:string,locale:Locale)=>taxonomy(catalog+'/'+encodeURIComponent(category)+'/subjects',locale),
};
