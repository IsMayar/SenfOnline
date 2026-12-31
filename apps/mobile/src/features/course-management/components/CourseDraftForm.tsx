import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { type CatalogEntry, type CourseFields, type CourseClassType } from '@senfonline/api-client';
import { courseCopy } from '@senfonline/i18n';
import { auth } from '@/lib/api/native-api-client';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
import { Button, Field, Label } from '@/components/ui';

type Options = {key:string;items:CatalogEntry[];failed:boolean};
function Choice({label,value,items,disabled,onChange}: {label:string;value:string;items:CatalogEntry[];disabled:boolean;onChange:(v:string)=>void}) {
  const {colors,rtl,locale}=usePreferences(),c=courseCopy[locale];
  const [expanded,setExpanded]=useState(false);
  return <View style={{gap:8}}>
    <Label>{label}</Label>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:expanded&&!disabled,disabled}} disabled={disabled}
      onPress={()=>setExpanded(v=>!v)} style={{borderWidth:1,borderColor:colors.border,borderRadius:12,padding:14,opacity:disabled?0.6:1}}>
      <Text style={{color:colors.text,fontSize:16,textAlign:rtl?'right':'left'}}>{items.find(x=>x.code===value)?.name??(value||c.choose)} ▾</Text>
    </Pressable>
    {expanded&&!disabled&&<View style={{gap:4}}>{items.map(item=><Pressable key={item.code} accessibilityRole="radio"
      accessibilityState={{selected:value===item.code}} onPress={()=>{onChange(item.code);setExpanded(false);}}
      style={{padding:12,minHeight:44,borderRadius:10,borderWidth:1,borderColor:value===item.code?colors.primary:colors.border}}>
      <Text style={{color:value===item.code?colors.primary:colors.text,textAlign:rtl?'right':'left',fontWeight:value===item.code?'700':'400'}}>{item.name}</Text>
    </Pressable>)}</View>}
  </View>;
}

export function CourseDraftForm({fields,onChange,disabled,onTaxonomyValid}:{
  fields:CourseFields;onChange:(f:CourseFields)=>void;disabled:boolean;onTaxonomyValid:(v:boolean)=>void;
}) {
  const {locale,t}=usePreferences(),c=courseCopy[locale];
  const [categories,setCategories]=useState<Options|null>(null),[subjects,setSubjects]=useState<Options|null>(null),[attempt,setAttempt]=useState(0);
  const categoryKey=locale+':'+attempt,subjectKey=categoryKey+':'+fields.categoryCode;
  const categoryOptions=categories?.key===categoryKey?categories:null,subjectOptions=subjects?.key===subjectKey?subjects:null;
  useEffect(()=>{
    let active=true;
    void auth.courseCategories(locale).then(items=>{if(active)setCategories({key:categoryKey,items,failed:false});},
      ()=>{if(active)setCategories({key:categoryKey,items:[],failed:true});});
    return ()=>{active=false;};
  },[locale,categoryKey]);
  useEffect(()=>{
    let active=true;
    if(fields.categoryCode)void auth.courseSubjects(fields.categoryCode,locale).then(items=>{if(active)setSubjects({key:subjectKey,items,failed:false});},
      ()=>{if(active)setSubjects({key:subjectKey,items:[],failed:true});});
    return ()=>{active=false;};
  },[fields.categoryCode,locale,subjectKey]);
  const valid=Boolean(categoryOptions?.items.some(x=>x.code===fields.categoryCode)&&subjectOptions?.items.some(x=>x.code===fields.subjectCode));
  useEffect(()=>{onTaxonomyValid(valid);},[valid,onTaxonomyValid]);
  function set<K extends keyof CourseFields>(key:K,value:CourseFields[K]) {onChange({...fields,[key]:value});}
  return <>
    <Field label={c.name} value={fields.title} maxLength={160} editable={!disabled} onChangeText={v=>set('title',v)}/>
    <Field label={c.description} value={fields.description} maxLength={4000} multiline editable={!disabled} onChangeText={v=>set('description',v)}/>
    {(categoryOptions?.failed||subjectOptions?.failed)&&<><Label>{c.taxonomyUnavailable}</Label><Button secondary title={t.retry} disabled={disabled} onPress={()=>{onTaxonomyValid(false);setAttempt(n=>n+1);}}/></>}
    <Choice label={c.category} value={fields.categoryCode} items={categoryOptions?.items??[]} disabled={disabled||!categoryOptions||categoryOptions.failed}
      onChange={v=>{onTaxonomyValid(false);onChange({...fields,categoryCode:v,subjectCode:''});}}/>
    <Choice key={subjectKey} label={c.subject} value={fields.subjectCode} items={subjectOptions?.items??[]} disabled={disabled||!subjectOptions||subjectOptions.failed}
      onChange={v=>{onTaxonomyValid(Boolean(categoryOptions?.items.some(x=>x.code===fields.categoryCode)&&subjectOptions?.items.some(x=>x.code===v)));set('subjectCode',v);}}/>
    <Choice label={c.classType} value={fields.classType} items={[{code:'PRIVATE',name:c.private},{code:'GROUP',name:c.group}]} disabled={disabled}
      onChange={v=>{const classType=v as CourseClassType;onChange({...fields,classType,capacity:classType==='PRIVATE'?'1':'2'});}}/>
    <Field label={c.capacity} value={fields.capacity} maxLength={2} keyboardType="number-pad" editable={!disabled&&fields.classType==='GROUP'} onChangeText={v=>set('capacity',v)}/>
    <Field label={c.languages} value={fields.languages} multiline maxLength={2420} editable={!disabled} onChangeText={v=>set('languages',v)}/>
    <Label muted>{c.lineHint}</Label>
    <Field label={c.objectives} value={fields.learningObjectives} multiline maxLength={8020} editable={!disabled} onChangeText={v=>set('learningObjectives',v)}/>
    <Label muted>{c.lineHint}</Label>
  </>;
}
