import type { CatalogEntry,CourseDecision,CourseDetail,CourseDraft,CoursePage,CourseQueueItem,CourseReviewStatus,CourseSummary } from '@senfonline/api-client';
import type { Locale } from '@senfonline/i18n';
import { api } from '@/features/auth/api/web-auth-client';

const owner='auth/web/me/courses', admin='auth/web/admin/courses', catalog='auth/web/me/catalog/categories';
const path=(root:string,id:string)=>root+'/'+encodeURIComponent(id);
const page=(offset:number,extra:Record<string,string>={})=>'?'+new URLSearchParams({...extra,limit:'25',offset:String(offset)});
async function taxonomy(root:string,locale:Locale):Promise<CatalogEntry[]> {
  const items:CatalogEntry[]=[];
  let offset:number|null=0;
  while(offset!==null){
    const result:CoursePage<CatalogEntry>=await api(root+'?'+new URLSearchParams({locale,limit:'100',offset:String(offset)}));
    items.push(...result.items);
    if(result.nextOffset!==null&&(result.nextOffset<=offset||result.nextOffset>10000))throw new Error('Invalid taxonomy pagination');
    offset=result.nextOffset;
  }
  return items;
}
export const courses={
  list:(offset=0)=>api<CoursePage<CourseSummary>>(owner+page(offset)),
  detail:(id:string)=>api<CourseDetail>(path(owner,id)),
  create:(draft:CourseDraft)=>api<CourseDetail>(owner,'POST',draft,true),
  update:(id:string,version:number,draft:CourseDraft)=>api<CourseDetail>(path(owner,id),'PUT',{...draft,version},true),
  submit:(id:string,version:number)=>api<CourseDetail>(path(owner,id)+'/submit','POST',{version},true),
  discard:(id:string,version:number)=>api<void>(path(owner,id)+'/discard','POST',{version},true),
  categories:(locale:Locale)=>taxonomy(catalog,locale),
  subjects:(category:string,locale:Locale)=>taxonomy(path(catalog,category)+'/subjects',locale),
};
export const courseAdmin={
  queue:(status:CourseReviewStatus,offset=0)=>api<CoursePage<CourseQueueItem>>(admin+page(offset,{status})),
  detail:(id:string)=>api<CourseDetail>(path(admin,id)),
  decide:(id:string,version:number,decision:CourseDecision,reason:string,mfaCode:string)=>
    api<CourseDetail>(path(admin,id)+'/decision','POST',{version,decision,reason,mfaCode},true),
};
