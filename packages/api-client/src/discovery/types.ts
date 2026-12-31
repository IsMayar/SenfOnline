import type { CourseClassType } from '../course/types.ts';
import type { Account } from '../auth/types.ts';

export type DiscoveryFilter = {
  locale?: Account['locale'];
  q?: string;
  category?: string;
  subject?: string;
  language?: string;
  classType?: CourseClassType;
  teacherId?: string;
  sort?: 'newest'|'title';
  limit?: number;
  offset?: number;
};
export type TeacherDiscoveryFilter = Omit<DiscoveryFilter,'teacherId'|'sort'>;
export type DiscoveryPage<T> = {items:T[];nextOffset:number|null;stagingOnly:true;publicVisible:false};
export type DiscoveryCourseCard = {
  id:string;title:string;categoryCode:string;categoryName:string;subjectCode:string;subjectName:string;
  classType:CourseClassType;capacity:number;languages:string[];teacherId:string;teacherName:string;
};
export type DiscoveryCourseDetail = {
  course:DiscoveryCourseCard;description:string;learningObjectives:string[];stagingOnly:true;publicVisible:false;
};
export type DiscoveryTeacherCard = {
  id:string;displayName:string;headline:string;yearsExperience:number|null;courseCount:number;
};
export type DiscoveryTeacherDetail = {
  teacher:DiscoveryTeacherCard;biography:string;stagingOnly:true;publicVisible:false;
};
