import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { courseCopy } from '@senfonline/i18n';
import { auth } from '@/lib/api/native-api-client';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
import { Screen } from '@/components/layout/Screen';
import { Button, Label } from '@/components/ui';
import { CourseBadge, CoursePanel } from '../components/CoursePanel';
import { useCourseResource } from '../hooks/use-course-resource';
import { courseError } from '../lib/course-errors';

export default function TeacherCoursesScreen() {
  const router=useRouter(),{locale,t}=usePreferences(),c=courseCopy[locale];
  const [offset,setOffset]=useState(0);
  const loader=useCallback(()=>auth.listCourses(offset),[offset]);
  const {data,loading,error,reload}=useCourseResource(loader);
  return <Screen>
    <Label heading>{c.title}</Label><Label muted>{c.subtitle}</Label>
    <Label muted>{c.staging}</Label>
    {loading&&<Label muted>{t.checking}</Label>}
    {error!==undefined&&<Label>{courseError(error,c,t)}</Label>}
    {data&&<>
      <Button title={c.create} onPress={()=>router.push('/courses/new')}/>
      {!data.items.length&&<CoursePanel><Label>{offset===0?c.noCourses:c.empty}</Label></CoursePanel>}
      {data.items.map(course=><CoursePanel key={course.id}>
        <CourseBadge status={course.status}/><Label heading>{course.title}</Label>
        <Label>{course.classType==='PRIVATE'?c.private:c.group} · {c.capacity}: {course.capacity}</Label>
        <Label muted>{c.updated}: {new Date(course.updatedAt).toLocaleString(locale)}</Label>
        <Button secondary title={c.open} onPress={()=>router.push({pathname:'/courses/[id]',params:{id:course.id}})}/>
      </CoursePanel>)}
      <View style={{gap:8}}>
        <Label muted>{c.page} {Math.floor(offset/25)+1}</Label>
        <Button secondary title={c.previous} disabled={offset===0} onPress={()=>setOffset(n=>Math.max(0,n-25))}/>
        <Button secondary title={c.next} disabled={data.nextOffset===null||data.nextOffset<=offset||data.nextOffset>10000} onPress={()=>{if(data.nextOffset!==null)setOffset(data.nextOffset);}}/>
      </View>
    </>}
    <Button secondary title={c.reload} disabled={loading} onPress={()=>void reload()}/>
    <Button secondary title={t.back} onPress={()=>router.replace('/account')}/>
  </Screen>;
}
