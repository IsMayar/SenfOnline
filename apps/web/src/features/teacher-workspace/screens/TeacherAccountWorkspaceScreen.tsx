'use client';
import { useState,type ReactNode } from 'react';
import Link from 'next/link';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { StudentCard,StudentHeading,StudentIcon } from '@/features/student-workspace/components/StudentShell';
import { TeacherShell } from '../components/TeacherShell';
import { teacherNav,type TeacherView } from '../lib/teacher-design';

type Props={name:string;timeZone:string;initialView:TeacherView;profile:ReactNode;preferences:ReactNode;security:ReactNode;teacherEntry:ReactNode;coursesEnabled:boolean;onSignOut:()=>void;busy:boolean;error:string;message:string};
const titles:Partial<Record<TeacherView,string>>={courses:'Live courses','private-lessons':'Private lessons',calendar:'Teaching calendar',students:'Students',recordings:'Session recordings',messages:'Messages',notifications:'Notifications','teacher-profile':'Teacher profile',preferences:'Preferences',security:'Account & security',support:'Help & support','workspace-menu':'Workspace menu','course-setup':'Create live class'};
export function TeacherAccountWorkspace({name,timeZone,initialView,profile,preferences,security,teacherEntry,coursesEnabled,onSignOut,busy,error,message}:Props){
 const [view,setView]=useState<TeacherView>(initialView);
 const {locale,t}=usePreferences();
 const date=(()=>{try{return new Intl.DateTimeFormat(locale,{weekday:'long',month:'long',day:'numeric',timeZone}).format(new Date())+' · '+timeZone;}catch{return timeZone;}})();
 const unavailable=<StudentCard className="student-empty"><StudentIcon name="book"/><h2>{t.unavailable}</h2><p>This feature is not connected yet.</p></StudentCard>;
 const courseLink=coursesEnabled?<Link className="student-btn" href="/account/courses">Manage live classes</Link>:<p>{t.unavailable}</p>;
 const settings=['teacher-profile','preferences','security'].includes(view);
 return <TeacherShell view={view} name={name} coursesEnabled={coursesEnabled} onNavigate={setView}>
 {view==='dashboard'?<><StudentHeading title={'Welcome back, '+name.split(' ')[0]+'!'} subtitle={date}/><div className="student-stats">{[['Published courses','book'],['Active learners','user'],['Upcoming classes','calendar']].map(([label,icon])=><StudentCard className="student-stat" key={label}><strong><StudentIcon name={icon}/>—</strong><p>{label}</p></StudentCard>)}</div><div className="teacher-dashboard-grid"><div><div className="student-next"><div><b>Teaching workspace</b><h2>Manage your live classes</h2><p>Plan and manage your classes. Live scheduling is not connected yet.</p>{courseLink}</div></div><div className="student-section-title"><h2>Upcoming classes</h2><button onClick={()=>setView('calendar')}>Calendar →</button></div>{unavailable}</div><div><StudentCard className="teacher-quick"><h3>Quick actions</h3><div className="student-stack">{coursesEnabled&&<Link href="/account/courses/new" className="student-btn">Create live class</Link>}<button className="student-btn outline" onClick={()=>setView('teacher-profile')}>Manage account</button></div></StudentCard>{teacherEntry}</div></div></>:<>
 <StudentHeading title={titles[view]??'Teacher workspace'} subtitle={settings?'Manage your SenfOnline teacher account.':'Manage teaching and your account.'}/>
 {settings&&<div className="student-tabs settings">{(['teacher-profile','preferences','security'] as const).map((v,i)=><button type="button" key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{[t.profile,'Preferences',t.security][i]}</button>)}</div>}
 {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}
 {settings?<div className="teacher-form-width">{view==='teacher-profile'?<>{profile}{teacherEntry}</>:view==='preferences'?preferences:security}</div>:view==='workspace-menu'?<div className="teacher-menu student-stack">{teacherNav.filter(([v])=>!['dashboard','earnings'].includes(v)).map(([v,label,icon])=>v==='courses'&&coursesEnabled?<Link key={v} href="/account/courses" className="student-card student-menu-link"><StudentIcon name={icon}/>{label}<span>→</span></Link>:<button key={v} className="student-card student-menu-link" onClick={()=>setView(v)}><StudentIcon name={icon}/>{label}<span>→</span></button>)}<button className="student-btn outline" disabled={busy} onClick={onSignOut}>{t.signOut}</button></div>:view==='support'?<div className="student-stack">{[['Teacher help center','/help-center'],['Contact support','/contact-us'],['Report a safety concern','/contact-us']].map(([label,href])=><StudentCard key={label} className="student-row"><h3>{label}</h3><Link href={href}>Open →</Link></StudentCard>)}</div>:view==='courses'?<StudentCard>{courseLink}</StudentCard>:unavailable}
 </>}
 </TeacherShell>;
}
