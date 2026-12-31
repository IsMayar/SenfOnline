import { useCallback, useRef, useState } from 'react';
import { Alert, BackHandler, Text } from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { isCourseComplete, isCourseEditable, parseCourseDraft, toCourseFields, type CourseDetail } from '@senfonline/api-client';
import { courseCopy, teacherCopy } from '@senfonline/i18n';
import { auth } from '@/lib/api/native-api-client';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
import { Screen } from '@/components/layout/Screen';
import { Button, Label } from '@/components/ui';
import { CourseBadge, CoursePanel } from '../components/CoursePanel';
import { CourseDraftForm } from '../components/CourseDraftForm';
import { CourseOverview, CourseHistory } from '../components/CourseOverview';
import { useCourseResource } from '../hooks/use-course-resource';
import { courseError } from '../lib/course-errors';

export function TeacherCourseEditorScreen({id}:{id?:string}) {
  const router=useRouter(),{locale,t}=usePreferences(),c=courseCopy[locale];
  // Check teacher authorization on the server even for a directly opened blank editor.
  const loader=useCallback(async():Promise<CourseDetail|null>=>id===undefined?(await auth.listCourses(),null):auth.courseDetail(id),[id]);
  const resource=useCourseResource(loader);
  const [notice,setNotice]=useState('');
  return <Screen>
    <Stack.Screen options={{gestureEnabled:false}}/>
    <Label heading>{id===undefined?c.create:c.details}</Label><Label muted>{c.staging}</Label>
    {resource.loading&&<Label muted>{t.checking}</Label>}
    {resource.error!==undefined&&<><Label>{courseError(resource.error,c,t)}</Label><Button secondary title={c.reload} onPress={()=>void resource.reload()}/></>}
    {!!notice&&resource.data!==undefined&&<Label>{notice}</Label>}
    {resource.data!==undefined?<Editor key={resource.data?.version??'new'} course={resource.data}
      replace={resource.replace} reload={()=>{setNotice('');return resource.reload();}} generation={resource.generation} setMessage={setNotice}/>:
      <Button secondary title={c.back} onPress={()=>router.replace('/courses')}/>}
  </Screen>;
}

function Editor({course,replace,reload,generation,setMessage}:{course:CourseDetail|null;replace:(d:CourseDetail)=>void;reload:()=>Promise<void>;generation:{current:number};setMessage:(s:string)=>void}) {
  const router=useRouter(),{locale,t,colors}=usePreferences(),c=courseCopy[locale],teacher=teacherCopy[locale];
  const [fields,setFields]=useState(()=>toCourseFields(course??undefined)),[taxonomyValid,setTaxonomyValid]=useState(false);
  const [busy,setBusy]=useState(false),[stale,setStale]=useState(false),[error,setError]=useState('');
  const lock=useRef(false),dirty=JSON.stringify(fields)!==JSON.stringify(toCourseFields(course??undefined));
  function confirmLeave(next:()=>void) {
    if(lock.current)return;
    if(!dirty){next();return;}
    Alert.alert(teacher.unsaved,teacher.reloadConfirm,[{text:c.cancel,style:'cancel'},{text:c.confirm,onPress:next}]);
  }
  const leaveRef=useRef(confirmLeave);leaveRef.current=confirmLeave;
  useFocusEffect(useCallback(()=>{
    const listener=BackHandler.addEventListener('hardwareBackPress',()=>{leaveRef.current(()=>router.replace('/courses'));return true;});
    return ()=>listener.remove();
  },[router]));
  async function mutate(task:()=>Promise<CourseDetail|void>,success:string,discard=false) {
    if(lock.current||stale||!auth.coursesEnabled)return;
    const current=generation.current;
    lock.current=true;setBusy(true);setMessage('');setError('');
    try {
      const result=await task();
      if(generation.current!==current)return;
      if(discard){router.replace('/courses');return;}
      if(result){
        if(!course){router.replace({pathname:'/courses/[id]',params:{id:result.id}});return;}
        replace(result);setMessage(success);
      }
    } catch(e) {
      if(generation.current!==current)return;
      if(!auth.hasSession){router.replace('/sign-in');return;}
      setError(courseError(e,c,t));setStale(true);
    } finally {lock.current=false;if(generation.current===current)setBusy(false);}
  }
  const disabled=busy||stale,editable=!course||isCourseEditable(course.status);
  function save() {
    const draft=parseCourseDraft(fields);
    if(!draft||!taxonomyValid){setError(c.invalid);return;}
    void mutate(()=>course?auth.updateCourse(course.id,course.version,draft):auth.createCourse(draft),c.saved);
  }
  function discard() {
    if(!course||course.status!=='DRAFT')return;
    Alert.alert(c.discard,c.confirmDiscard,[{text:c.cancel,style:'cancel'},{text:c.confirm,style:'destructive',onPress:()=>void mutate(()=>auth.discardCourse(course.id,course.version),'',true)}]);
  }
  return <>
    {course&&<CoursePanel><Label heading>{course.title}</Label><CourseBadge status={course.status}/></CoursePanel>}
    {busy&&<Label muted>{t.busy}</Label>}
    {!!error&&<Text accessibilityRole="alert" style={{color:colors.text}}>{error}</Text>}
    {editable?<CoursePanel>
      <Label heading>{course?c.edit:c.create}</Label>
      <CourseDraftForm fields={fields} onChange={v=>{setFields(v);setError('');setMessage('');}} disabled={disabled} onTaxonomyValid={setTaxonomyValid}/>
      <Button title={c.save} disabled={disabled||!taxonomyValid||(!!course&&!dirty)} onPress={save}/>
      {course&&<>
        <Button title={course.status==='CHANGES_REQUESTED'?c.resubmit:c.submit} disabled={disabled||dirty||!taxonomyValid||!isCourseComplete(course)} onPress={()=>void mutate(()=>auth.submitCourse(course.id,course.version),c.sent)}/>
        {dirty?<Label muted>{c.saveBefore}</Label>:!isCourseComplete(course)&&<Label muted>{c.incomplete}</Label>}
        {course.status==='DRAFT'&&<Button secondary title={c.discard} disabled={disabled} onPress={discard}/>}
      </>}
    </CoursePanel>:<><Label muted>{c.immutable}</Label><CourseOverview course={course}/></>}
    {course&&<CourseHistory course={course}/>}
    <Button secondary title={c.reload} disabled={busy} onPress={()=>confirmLeave(()=>void reload())}/>
    <Button secondary title={c.back} disabled={busy} onPress={()=>confirmLeave(()=>router.replace('/courses'))}/>
  </>;
}
