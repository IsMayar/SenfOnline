'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AdminShell, AdminHeading } from '@/features/admin-workspace/components/AdminShell';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { TeacherShell } from '@/features/teacher-workspace/components/TeacherShell';
import { StudentHeading } from '@/features/student-workspace/components/StudentShell';
import type { TeacherView } from '@/features/teacher-workspace/lib/teacher-design';
import { courseCopy } from '@senfonline/i18n';
export function CourseWorkspace({admin=false,title,children,view='courses'}:{admin?:boolean;title:string;children:ReactNode;view?:TeacherView}){
  const {locale}=usePreferences(),c=courseCopy[locale];
  if(!admin)return <TeacherShell view={view}>
    <StudentHeading title={title} subtitle={c.subtitle} back={view==='courses'?undefined:<Link href="/account/courses">← {c.list}</Link>}/>
    <p className="staging-note">{c.staging}</p>
    <div className="course-workspace">{children}</div>
  </TeacherShell>;
  return <AdminShell view={title===c.review?'course-detail':'live-courses'}>
    <div className="course-workspace">
      <AdminHeading title={title} back={title===c.review?<Link href="/admin/courses">← {c.adminTitle}</Link>:undefined}/>
      <p className="staging-note">{c.staging}</p>
      {children}
    </div>
  </AdminShell>;
}
