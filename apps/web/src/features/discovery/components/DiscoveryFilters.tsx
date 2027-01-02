'use client';
import { useState,useEffect,type FormEvent } from 'react';
import type { CatalogEntry } from '@senfonline/api-client';
import { discoveryCopy,courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { discovery } from '../api/discovery-client';

type Options={key:string;items:CatalogEntry[];failed:boolean};
export function DiscoveryFilters({kind,params,onApply,onClear}:{kind:'courses'|'teachers';params:URLSearchParams;onApply:(q:URLSearchParams)=>void;onClear:()=>void}){
  const {locale,t}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
  const [category,setCategory]=useState(params.get('category')??''),[subject,setSubject]=useState(params.get('subject')??'');
  const [categories,setCategories]=useState<Options|null>(null),[subjects,setSubjects]=useState<Options|null>(null),[attempt,setAttempt]=useState(0);
  const categoryKey=locale+':'+attempt,subjectKey=categoryKey+':'+category;
  const available=categories?.key===categoryKey?categories:null,availableSubjects=subjects?.key===subjectKey?subjects:null;
  useEffect(()=>{
    let active=true;
    void discovery.categories(locale).then(items=>{if(active)setCategories({key:categoryKey,items,failed:false});},
      ()=>{if(active)setCategories({key:categoryKey,items:[],failed:true});});
    return()=>{active=false;};
  },[categoryKey,locale]);
  useEffect(()=>{
    let active=true;
    if(category)void discovery.subjects(category,locale).then(items=>{if(active)setSubjects({key:subjectKey,items,failed:false});},
      ()=>{if(active)setSubjects({key:subjectKey,items:[],failed:true});});
    return()=>{active=false;};
  },[category,subjectKey,locale]);
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fields=new FormData(e.currentTarget),next=new URLSearchParams();
    for(const key of ['q','language','classType','sort']){
      const value=String(fields.get(key)??'').trim();if(value)next.set(key,value);
    }
    if(category)next.set('category',category);
    if(category&&subject)next.set('subject',subject);
    const teacherId=params.get('teacherId');if(kind==='courses'&&teacherId)next.set('teacherId',teacherId);
    onApply(next);
  }
  return <form className="panel discovery-filters" onSubmit={submit}>
    <h2>{c.filters}</h2>
    <div className="discovery-search">
      <label className="field">{c.search}<input dir="auto" type="search" name="q" maxLength={120} defaultValue={params.get('q')??''} placeholder={c.searchHint}/></label>
      <button type="submit" className="primary">{c.search}</button>
    </div>
    <div className="discovery-filter-grid">
      <label className="field">{cc.category}<select value={category} disabled={!available||available.failed} onChange={e=>{setCategory(e.target.value);setSubject('');}}>
        <option value="">{c.any}</option>{category&&!available?.items.some(x=>x.code===category)&&<option value={category}>{category}</option>}
        {available?.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
      <label className="field">{cc.subject}<select value={subject} disabled={!category||!availableSubjects||availableSubjects.failed} onChange={e=>setSubject(e.target.value)}>
        <option value="">{c.any}</option>{subject&&!availableSubjects?.items.some(x=>x.code===subject)&&<option value={subject}>{subject}</option>}
        {availableSubjects?.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
      <label className="field">{c.language}<input dir="auto" name="language" maxLength={120} defaultValue={params.get('language')??''} placeholder={c.languageHint}/></label>
      <label className="field">{cc.classType}<select name="classType" defaultValue={params.get('classType')??''}><option value="">{c.any}</option><option value="PRIVATE">{cc.private}</option><option value="GROUP">{cc.group}</option></select></label>
      {kind==='courses'&&<label className="field">{c.sort}<select name="sort" defaultValue={params.get('sort')??'newest'}><option value="newest">{c.newest}</option><option value="title">{c.alphabetical}</option></select></label>}
    </div>
    {(available?.failed||availableSubjects?.failed)&&<p className="error" role="alert">{cc.taxonomyUnavailable} <button type="button" className="text-button" onClick={()=>setAttempt(n=>n+1)}>{t.retry}</button></p>}
    {params.has('teacherId')&&<p className="discovery-meta">{c.teacherFilter}</p>}
    <div className="discovery-actions"><button type="submit" className="primary">{c.apply}</button><button type="button" className="secondary" onClick={onClear}>{c.clear}</button></div>
  </form>;
}
