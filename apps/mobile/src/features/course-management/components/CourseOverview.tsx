import { View } from 'react-native';
import { type CourseDetail, courseDecisionReasons } from '@senfonline/api-client';
import { courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
import { Label } from '@/components/ui';
import { CoursePanel } from './CoursePanel';

export function CourseOverview({course}:{course:CourseDetail}) {
  const {locale}=usePreferences(),c=courseCopy[locale];
  const fields=[ [c.description,course.description??'—'],[c.category,course.categoryCode],[c.subject,course.subjectCode],
    [c.classType,course.classType==='PRIVATE'?c.private:c.group], [c.capacity,String(course.capacity)],
    [c.languages,course.languages.join(' · ')],[c.objectives,course.learningObjectives.join('\n')||'—'] ];
  return <CoursePanel>{fields.map(([label,value])=><View key={label} style={{gap:3}}><Label muted>{label}</Label><Label>{value}</Label></View>)}</CoursePanel>;
}
export function CourseHistory({course}:{course:CourseDetail}) {
  const {locale}=usePreferences(),c=courseCopy[locale];
  return <CoursePanel><Label heading>{c.history}</Label>
    {course.reviewHistory.length===0&&<Label muted>{c.noHistory}</Label>}
    {course.reviewHistory.map((event,i)=>{
      const allowed:readonly string[]=courseDecisionReasons[event.decision]??[];
      const reason=allowed.includes(event.reasonCode)?c[event.reasonCode as keyof typeof c]:c.reason;
      return <View key={event.reviewedVersion+'-'+i} style={{gap:4}}>
        <Label>{c[event.decision]} · {c.version} {event.reviewedVersion}</Label>
        <Label>{reason}</Label><Label muted>{new Date(event.decidedAt).toLocaleString(locale)}</Label>
      </View>;
    })}
  </CoursePanel>;
}
