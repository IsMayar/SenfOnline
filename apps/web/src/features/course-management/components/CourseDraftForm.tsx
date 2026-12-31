'use client';
import { useEffect,useState,type FormEvent } from 'react';
import type { CatalogEntry,CourseDetail,CourseDraft,CourseClassType } from '@senfonline/api-client';
import { courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { courses } from '../api/course-client';
import { toCourseFields,parseCourseDraft,isCourseComplete } from '@senfonline/api-client';

type Options={key:string;items:CatalogEntry[];failed:boolean};
export function CourseDraftForm({course,busy,onSave,onSubmit,onDiscard}:{course?:CourseDetail;busy:boolean;onSave:(draft:CourseDraft)=>Promise<void>;onSubmit?:()=>Promise<void>;onDiscard?:()=>Promise<void>}){
  const {locale,t}=usePreferences(),c=courseCopy[locale];
  const [fields,setFields]=useState(()=>toCourseFields(course));
  const [categories,setCategories]=useState<Options|null>(null),[subjects,setSubjects]=useState<Options|null>(null);
  const [attempt,setAttempt]=useState(0),[invalid,setInvalid]=useState(false),[confirmDiscard,setConfirmDiscard]=useState(false);
  const [initial]=useState(()=>JSON.stringify(toCourseFields(course)));
  const categoryKey=locale+':'+attempt,subjectKey=categoryKey+':'+fields.categoryCode;
  const categoryOptions=categories?.key===categoryKey?categories:null,subjectOptions=subjects?.key===subjectKey?subjects:null;
  useEffect(()=>{
    let active=true;
    void courses.categories(locale).then(items=>{if(active)setCategories({key:categoryKey,items,failed:false});},
      ()=>{if(active)setCategories({key:categoryKey,items:[],failed:true});});
    return()=>{active=false;};
  },[locale,categoryKey]);
  useEffect(()=>{
    let active=true;
    if(fields.categoryCode)void courses.subjects(fields.categoryCode,locale).then(items=>{if(active)setSubjects({key:subjectKey,items,failed:false});},
      ()=>{if(active)setSubjects({key:subjectKey,items:[],failed:true});});
    return()=>{active=false;};
  },[fields.categoryCode,locale,subjectKey]);
  const taxonomyValid=Boolean(categoryOptions?.items.some(x=>x.code===fields.categoryCode)&&subjectOptions?.items.some(x=>x.code===fields.subjectCode));
  const dirty=initial!==JSON.stringify(fields),parsed=parseCourseDraft(fields);
  function set<K extends keyof typeof fields>(key:K,value:(typeof fields)[K]){setFields(prev=>({...prev,[key]:value}));setInvalid(false);}
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;
    if(!parsed||!taxonomyValid){setInvalid(true);return;}
    await onSave(parsed);
  }
  return <section className="panel">
    <h2>{course?c.edit:c.create}</h2>
    {(categoryOptions?.failed||subjectOptions?.failed)&&<div className="error" role="alert">{c.taxonomyUnavailable} <button className="text-button" onClick={()=>setAttempt(n=>n+1)}>{t.retry}</button></div>}
    {invalid&&<p className="error" role="alert">{c.invalid}</p>}
    <form className="auth-form teacher-form course-form" onSubmit={save}>
      <fieldset disabled={busy}>
        <label className="field">{c.name}<input required maxLength={160} value={fields.title} dir="auto" onChange={e=>set('title',e.target.value)}/></label>
        <label className="field">{c.description}<textarea maxLength={4000} rows={5} value={fields.description} dir="auto" onChange={e=>set('description',e.target.value)}/></label>
        <div className="course-field-grid">
          <label className="field">{c.category}<select required value={fields.categoryCode} disabled={!categoryOptions||categoryOptions.failed} onChange={e=>{setFields(prev=>({...prev,categoryCode:e.target.value,subjectCode:''}));setInvalid(false);}}>
            <option value="">{c.choose}</option>
            {fields.categoryCode&&!categoryOptions?.items.some(x=>x.code===fields.categoryCode)&&<option value={fields.categoryCode} disabled>{fields.categoryCode}</option>}
            {categoryOptions?.items.map(x=><option value={x.code} key={x.code}>{x.name}</option>)}
          </select></label>
          <label className="field">{c.subject}<select required value={fields.subjectCode} disabled={!fields.categoryCode||!subjectOptions||subjectOptions.failed} onChange={e=>set('subjectCode',e.target.value)}>
            <option value="">{c.choose}</option>
            {fields.subjectCode&&!subjectOptions?.items.some(x=>x.code===fields.subjectCode)&&<option value={fields.subjectCode} disabled>{fields.subjectCode}</option>}
            {subjectOptions?.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}
          </select></label>
        </div>
        <div className="course-field-grid">
          <label className="field">{c.classType}<select value={fields.classType} onChange={e=>{const classType=e.target.value as CourseClassType;setFields(prev=>({...prev,classType,capacity:classType==='PRIVATE'?'1':'2'}));}}><option value="PRIVATE">{c.private}</option><option value="GROUP">{c.group}</option></select></label>
          <label className="field">{c.capacity}<input type="number" required min={fields.classType==='PRIVATE'?1:2} max={fields.classType==='PRIVATE'?1:50} step={1} value={fields.capacity} readOnly={fields.classType==='PRIVATE'} onChange={e=>set('capacity',e.target.value)}/></label>
        </div>
        <label className="field">{c.languages}<textarea required rows={3} maxLength={2420} value={fields.languages} dir="auto" onChange={e=>set('languages',e.target.value)}/><small>{c.lineHint}</small></label>
        <label className="field">{c.objectives}<textarea rows={4} maxLength={8020} value={fields.learningObjectives} dir="auto" onChange={e=>set('learningObjectives',e.target.value)}/><small>{c.lineHint}</small></label>
        <button className="primary" type="submit" disabled={!taxonomyValid||(!!course&&!dirty)}>{busy?t.busy:c.save}</button>
      </fieldset>
    </form>
    {course&&onSubmit&&<div className="teacher-actions">
      <button className="primary" disabled={busy||dirty||!isCourseComplete(course)||!taxonomyValid} onClick={()=>void onSubmit()}>{course.status==='CHANGES_REQUESTED'?c.resubmit:c.submit}</button>
      {dirty?<small>{c.saveBefore}</small>:!isCourseComplete(course)&&<small>{c.incomplete}</small>}
      {onDiscard&&<button className="teacher-danger" disabled={busy} onClick={()=>setConfirmDiscard(true)}>{c.discard}</button>}
      {confirmDiscard&&<div className="teacher-confirm" role="group" aria-label={c.confirmDiscard}><p>{c.confirmDiscard}</p><div>
        <button className="teacher-danger" disabled={busy} onClick={()=>{setConfirmDiscard(false);void onDiscard?.();}}>{c.confirm}</button>
        <button className="secondary" disabled={busy} onClick={()=>setConfirmDiscard(false)}>{c.cancel}</button>
      </div></div>}
    </div>}
  </section>;
}
