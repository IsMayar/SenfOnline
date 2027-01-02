'use client';
import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { StudentIcon } from '@/features/student-workspace/components/StudentShell';
import { initials } from '@/features/student-workspace/lib/student-design';
import { teacherActive,teacherMobileActive,teacherNav,teacherPreviewPath,type TeacherView } from '../lib/teacher-design';
export function TeacherPortrait({name='Ahmad R.',preview=false}:{name?:string;preview?:boolean}){
 return preview?<Image className="teacher-portrait" src="/images/education/design-preview/teacher-0.webp" width={160} height={160} alt=""/>:<span className="student-avatar">{initials(name)}</span>;
}
export function TeacherShell({view,name='Teacher',preview=false,coursesEnabled=true,onNavigate,children}:{view:TeacherView;name?:string;preview?:boolean;coursesEnabled?:boolean;onNavigate?:(v:TeacherView)=>void;children:ReactNode}){
 const {locale,t}=usePreferences();const active=teacherActive(view),mobile=teacherMobileActive(view);
 const target=(v:TeacherView)=>preview?teacherPreviewPath(v):v==='courses'&&coursesEnabled?'/account/courses':v==='course-setup'&&coursesEnabled?'/account/courses/new':'/account?teacherView='+v;
 const nav=(v:TeacherView,label:ReactNode,icon?:string,selected=false)=>onNavigate&&!preview&&v!=='courses'&&v!=='course-setup'?<button type="button" className={selected?'selected':''} aria-current={selected?'page':undefined} onClick={()=>onNavigate(v)}>{icon&&<StudentIcon name={icon}/>}<span>{label}</span></button>:<Link className={selected?'selected':''} href={target(v)} aria-current={selected?'page':undefined}>{icon&&<StudentIcon name={icon}/>}<span>{label}</span></Link>;
 return <div className="student-shell teacher-dash">
 <aside className="student-sidebar"><BrandLogo/><div className="student-sidebar-caption">TEACHER WORKSPACE</div><nav aria-label="Teacher workspace">{teacherNav.filter(([v])=>preview||v!=='earnings').map(([v,label,icon])=><div key={v}>{nav(v,label,icon,active===v)}</div>)}</nav><div className="student-identity"><TeacherPortrait name={name} preview={preview}/><div><strong>{name}</strong><small>Teacher</small></div></div></aside>
 <header className="student-top"><div className="student-mobile-logo"><BrandLogo/></div><strong className="student-desktop-label">Teacher workspace</strong><div className="student-top-actions">{(preview||coursesEnabled)&&<Link href={target('course-setup')} className="student-btn teacher-create">Create live class</Link>}<div className="student-icon-link">{nav('notifications',<span className="student-sr">Notifications</span>,'bell')}</div><details className="student-prefs"><summary aria-label={t.locale+' / '+t.theme}>{locale==='en'?'EN':locale==='fa-AF'?'DA':locale==='ps-AF'?'PS':'AR'} ⌄</summary><div><PreferencesControls/></div></details><div className="student-icon-link">{nav('teacher-profile',<TeacherPortrait name={name} preview={preview}/>)}</div><div className="student-mobile-menu student-icon-link">{nav('workspace-menu',<span className="student-sr">Menu</span>,'menu')}</div></div></header>
 <main className="student-main">{children}</main>
 <nav className="student-bottom" aria-label="Mobile teacher workspace">{([['dashboard','Home','home'],['courses','Teach','book'],['calendar','Calendar','calendar'],['messages','Messages','message'],['workspace-menu','More','menu']] as const).map(([v,label,icon])=><div key={v}>{nav(v,label,icon,mobile===v)}</div>)}</nav>
 </div>;
}
