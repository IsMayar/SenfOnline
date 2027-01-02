'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { activeView, initials, studentNav, type StudentView } from '../lib/student-design';
export function StudentIcon({name}:{name:string}){
 const paths:Record<string,ReactNode>={
 home:<><path d="m3 11 9-8 9 8M5 10v11h14V10M10 21v-7h4v7"/></>,
 book:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M6 9h3m6 0h3"/></>,
 user:<><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
 calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4M8 14h1m4 0h1"/></>,
 play:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 8 6 4-6 4Z"/></>,
 message:<><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-6 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M7 9h10M7 13h7"/></>,
 heart:<path d="M20 5c-3-3-6-1-8 2-2-3-5-5-8-2-5 5 3 12 8 16 5-4 13-11 8-16Z"/>,
 wallet:<><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M21 10h-6a3 3 0 0 0 0 6h6"/><circle cx="16" cy="13" r=".6"/></>,
 bell:<><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4"/></>,
 settings:<><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2"/></>,
 help:<><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 1-1 1-1 3m0 2h.01"/></>,
 menu:<path d="M4 6h16M4 12h16M4 18h16"/>,check:<path d="m4 12 5 5L20 6"/>,lock:<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,search:<><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>
 };
 return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]??paths.book}</svg>;
}
export function StudentShell({view,name,preview=false,discoveryEnabled=true,onNavigate,children}:{view:StudentView;name:string;preview?:boolean;discoveryEnabled?:boolean;onNavigate?:(view:StudentView)=>void;children:ReactNode}){
 const {locale,t}=usePreferences();const active=activeView(view);
 const nav=(target:StudentView,label:ReactNode,icon?:string,selected=false)=>preview?<Link className={selected?'selected':''} href={'/student-design-preview/'+target} aria-current={selected?'page':undefined}>{icon&&<StudentIcon name={icon}/>}<span>{label}</span></Link>:<button className={selected?'selected':''} type="button" onClick={()=>onNavigate?.(target)} aria-current={selected?'page':undefined}>{icon&&<StudentIcon name={icon}/>}<span>{label}</span></button>;
 const mobileActive=['private-lessons','my-courses','recordings'].includes(active)?'my-courses':['favorites','purchases','notifications','profile','support','workspace-menu'].includes(active)?'workspace-menu':active;
 return <div className="student-shell">
 <aside className="student-sidebar"><BrandLogo/><div className="student-sidebar-caption">STUDENT WORKSPACE</div><nav aria-label="Student workspace">{studentNav.filter(([key])=>preview||key!=='purchases').map(([key,label,icon])=><div key={key}>{nav(key,label,icon,active===key)}</div>)}</nav><div className="student-identity"><span className="student-avatar">{initials(name)}</span><div><strong>{name}</strong><small>Student</small></div></div></aside>
 <header className="student-top"><div className="student-mobile-logo"><BrandLogo/></div><strong className="student-desktop-label">Student workspace</strong><div className="student-top-actions"><Link className="student-btn outline student-explore" href={discoveryEnabled?"/explore-courses":"/"}>Explore classes</Link><div className="student-icon-link">{nav('notifications',<span className="student-sr">Notifications</span>,'bell')}</div><details className="student-prefs"><summary aria-label={t.locale+' / '+t.theme}>{locale==='en'?'EN':locale==='fa-AF'?'DA':locale==='ps-AF'?'PS':'AR'} ⌄</summary><div><PreferencesControls/></div></details><div className="student-icon-link">{nav('profile',<span className="student-avatar">{initials(name)}</span>)}</div><div className="student-mobile-menu student-icon-link">{nav('workspace-menu',<span className="student-sr">Menu</span>,'menu')}</div></div></header>
 <main className="student-main">{children}</main>
 <nav className="student-bottom" aria-label="Mobile student workspace">{([['dashboard','Home','home'],['my-courses','Learn','book'],['calendar','Calendar','calendar'],['messages','Messages','message'],['workspace-menu','More','menu']] as const).map(([key,label,icon])=><div key={key}>{nav(key,label,icon,mobileActive===key)}</div>)}</nav>
 </div>;
}
export function StudentHeading({title,subtitle,back}:{title:string;subtitle:string;back?:ReactNode}){return <header className="student-heading">{back&&<div className="student-back">{back}</div>}<h1>{title}</h1><p>{subtitle}</p></header>}
export function StudentCard({children,className=''}:{children:ReactNode;className?:string}){return <section className={'student-card '+className}>{children}</section>}
export function StudentTabs({labels,active,onChange}:{labels:string[];active:number;onChange:(i:number)=>void}){return <div className="student-tabs" role="group">{labels.map((label,i)=><button key={label} type="button" aria-pressed={active===i} onClick={()=>onChange(i)}>{label}</button>)}</div>}
