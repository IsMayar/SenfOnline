import { useLocalSearchParams } from 'expo-router';
import { TeacherCourseEditorScreen } from '@/features/course-management/screens/TeacherCourseEditorScreen';
export default function CourseDetailRoute() {
  const { id } = useLocalSearchParams<{id: string}>();
  return <TeacherCourseEditorScreen key={String(id)} id={typeof id==='string'?id:''} />;
}
