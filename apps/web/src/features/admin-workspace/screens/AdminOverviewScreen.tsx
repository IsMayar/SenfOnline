'use client';
import { useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCourseResource } from '@/features/course-management/hooks/use-course-resource';
import { auth } from '@/lib/api/web-api-client';
import { AdminShell,AdminHeading } from '../components/AdminShell';
import { AdminNotice } from '../components/AdminDesignComponents';
import { usePreferences } from '@/features/preferences/state/preferences-store';
export function AdminOverviewScreen({coursesEnabled}:{coursesEnabled:boolean}){
 const router=useRouter(),{t}=usePreferences();
 const load=useCallback(()=>auth.getAccount(),[]);
 const resource=useCourseResource('ADMIN',load,'overview');
 return <AdminShell view="dashboard" coursesEnabled={coursesEnabled} onSignOut={()=>{void auth.logout().then(()=>router.replace('/admin/sign-in')).catch(()=>router.replace('/account'));}}>
 <AdminHeading title="Platform overview" subtitle="Administration"/>
 {resource.loading&&<p role="status">{t.checking}</p>}{resource.error!==undefined&&<p role="alert" className="error">{t.denied}</p>}
 {resource.data&&<><div className="admin-detail-grid"><section><h2 className="admin-section-title">Needs attention</h2><section className="student-card admin-attention"><div><h3>Teacher applications</h3><p>Review identity and qualifications.</p><Link href="/admin/teacher-applications">Review applications →</Link></div></section>{coursesEnabled&&<section className="student-card admin-attention"><div><h3>Live course management</h3><p>Review submitted live classes.</p><Link href="/admin/courses">Review courses →</Link></div></section>}</section><aside><h2 className="admin-section-title">System status</h2><AdminNotice title="Payments not configured" warning>Payment integration remains postponed.</AdminNotice><section className="student-card"><h2>Recording policy</h2><p>Consented live-session replays only. No prerecorded courses.</p></section></aside></div><p>Platform analytics are not yet connected to a data source.</p></>}
 </AdminShell>;
}
