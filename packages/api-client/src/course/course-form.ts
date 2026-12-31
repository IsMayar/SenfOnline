import type { CourseClassType, CourseDraft, CourseStatus } from './types.ts';
export type CourseFields={title:string;description:string;categoryCode:string;subjectCode:string;classType:CourseClassType;capacity:string;languages:string;learningObjectives:string};
export function toCourseFields(draft?:CourseDraft):CourseFields {
  return draft?{...draft,description:draft.description??'',capacity:String(draft.capacity),languages:draft.languages.join('\n'),learningObjectives:draft.learningObjectives.join('\n')}:
    {title:'',description:'',categoryCode:'',subjectCode:'',classType:'PRIVATE',capacity:'1',languages:'',learningObjectives:''};
}
export function parseCourseDraft(fields:CourseFields):CourseDraft|null {
  const title=fields.title.trim(),description=fields.description.trim(),capacity=Number(fields.capacity);
  const lines=(s:string)=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const languages=lines(fields.languages),learningObjectives=lines(fields.learningObjectives);
  const code=(v:string)=>v.length<=64&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v);
  if(!title||title.length>160||description.length>4000||!code(fields.categoryCode)||!code(fields.subjectCode)
    ||!Number.isInteger(capacity)||(fields.classType==='PRIVATE'?capacity!==1:fields.classType!=='GROUP'||capacity<2||capacity>50)
    ||languages.length<1||languages.length>20||languages.some(x=>x.length>120)
    ||new Set(languages.map(x=>x.toLowerCase())).size!==languages.length||learningObjectives.length>20||learningObjectives.some(x=>x.length>400))return null;
  return {title,description:description||null,categoryCode:fields.categoryCode,subjectCode:fields.subjectCode,classType:fields.classType,capacity,languages,learningObjectives};
}
export const isCourseEditable=(status:CourseStatus)=>status==='DRAFT'||status==='CHANGES_REQUESTED';
export function isCourseComplete(draft:CourseDraft) {return Boolean(draft.description?.trim()&&draft.learningObjectives.length&&draft.languages.length);}
