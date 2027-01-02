// Reference-only fixture routes; unavailable in production builds.
import { notFound } from 'next/navigation';
import HomeScreen from '@/features/home/screens/HomeScreen';
import { BecomeTeacherScreen } from '@/features/teacher-onboarding/screens/BecomeTeacherScreen';
import { DiscoveryDirectoryScreen } from '@/features/discovery/screens/DiscoveryDirectoryScreen';
import { CourseDiscoveryDetailScreen } from '@/features/discovery/screens/CourseDiscoveryDetailScreen';
import { TeacherDiscoveryDetailScreen } from '@/features/discovery/screens/TeacherDiscoveryDetailScreen';
import { SubjectCategoryScreen } from '@/features/discovery/screens/SubjectCategoryScreen';
import { SubjectCategoriesScreen } from '@/features/discovery/screens/SubjectCategoriesScreen';
import { previewCourses,previewTeachers,previewCategories,previewCourseDetail,previewTeacherDetail } from '@/features/public-marketplace/lib/design-preview-data';
export const dynamic='force-dynamic';
const page=<T,>(items:T[])=>({items,nextOffset:null,stagingOnly:true as const,publicVisible:false as const});
export default async function Page({params}:{params:Promise<{screen:string}>}){
 if(process.env.NODE_ENV!=='development')notFound();
 const {screen}=await params;
 switch(screen){
  case 'home':return <HomeScreen teacherEnabled discoveryEnabled preview={previewCourses.slice(0,3)}/>;
  case 'become-a-teacher':return <BecomeTeacherScreen/>;
  case 'course-filters':return <DiscoveryDirectoryScreen kind="courses" initialFiltersOpen preview={page(previewCourses)}/>;
  case 'teacher-filters':return <DiscoveryDirectoryScreen kind="teachers" initialFiltersOpen preview={page(previewTeachers)}/>;
  case 'explore-courses':return <DiscoveryDirectoryScreen kind="courses" preview={page(previewCourses)}/>;
  case 'find-teachers':return <DiscoveryDirectoryScreen kind="teachers" preview={page(previewTeachers)}/>;
  case 'languages':return <SubjectCategoryScreen code="languages" preview={{category:previewCategories[0],subjects:[...previewCategories[0].subjects,...['French','German','Turkish','Other languages'].map(name=>({name,code:name.toLowerCase().replaceAll(' ','-')}))],courses:[previewCourses[0]],teachers:[previewTeachers[0]]}}/>;
  case 'subjects':return <SubjectCategoriesScreen preview={previewCategories}/>;
  case 'course-group':case 'course-private':{const i=screen.endsWith('private')?1:0;return <CourseDiscoveryDetailScreen id={previewCourses[i].id} preview={previewCourseDetail(i)}/>;}
  case 'teacher-group':case 'teacher-private':{const i=screen.endsWith('private')?1:0;return <TeacherDiscoveryDetailScreen id={previewTeachers[i].id} preview={{detail:previewTeacherDetail(i),courses:page([previewCourses[i]])}}/>;}
  default:notFound();
 }
}
