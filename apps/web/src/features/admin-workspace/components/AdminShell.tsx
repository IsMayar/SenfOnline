'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { StudentIcon } from '@/features/student-workspace/components/StudentShell';
import { adminActive,adminMobileActive,adminNav,adminPreviewPath,adminLivePath,type AdminView } from '../lib/admin-design';
import { useState } from 'react';
export function AdminIcon({name}:{name:string}){return name==='clock'?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l5 3"/></svg>:<StudentIcon name={name}/>;}
export function AdminShell({view,preview=false,children,coursesEnabled=true,onSignOut}:{view:AdminView;preview?:boolean;children:ReactNode;coursesEnabled?:boolean;onSignOut?:()=>void}){
 const {locale,t}=usePreferences(),router=useRouter(),[query,setQuery]=useState(''),[menu,setMenu]=useState(false);
 const shown=adminNav.filter(([v])=>preview||Boolean(adminLivePath(v))&&(coursesEnabled||v!=='live-courses'));
 const nav=(v:AdminView,label:ReactNode,icon:string,active:boolean)=>{const href=preview?adminPreviewPath(v):adminLivePath(v);return href?<Link href={href} className={active?'selected':''} aria-current={active?'page':undefined}><AdminIcon name={icon}/><span>{label}</span></Link>:null;};
 const mobile=adminMobileActive(view);
 return <div className="student-shell admin-shell">
 <aside className="student-sidebar"><BrandLogo/><div className="student-sidebar-caption">ADMIN CONSOLE</div><nav aria-label="Admin console">{shown.map(([v,label,icon])=><div key={v}>{nav(v,label,icon,adminActive(view)===v)}</div>)}</nav><div className="student-identity"><span className="student-avatar">AM</span><div><strong>Admin workspace</strong><small>Platform administrator</small></div></div></aside>
 <header className="student-top"><div className="student-mobile-logo"><BrandLogo/></div><strong className="student-desktop-label">Administration</strong><div className="student-top-actions">
 {preview&&<form className="student-search admin-global-search" onSubmit={e=>{e.preventDefault();const match=shown.find(([,label])=>label.toLowerCase().includes(query.trim().toLowerCase()));if(query.trim()&&match)router.push(adminPreviewPath(match[0]));}}><AdminIcon name="search"/><input aria-label="Search records" placeholder="Search records..." value={query} onChange={e=>setQuery(e.target.value)}/></form>}
 {preview&&<Link href={adminPreviewPath('notifications')} aria-label="Notifications"><AdminIcon name="bell"/></Link>}
 <details className="student-prefs"><summary aria-label={t.locale+' / '+t.theme}>{locale==='en'?'EN':locale==='fa-AF'?'DA':locale==='ps-AF'?'PS':'AR'} ⌄</summary><div><PreferencesControls/></div></details>
 {preview?<Link href={adminPreviewPath('admin-menu')} className="student-avatar" aria-label="Admin menu">AM</Link>:<Link href="/account" className="student-avatar" aria-label={t.account}>AM</Link>}
 {preview?<Link className="student-mobile-menu" href={adminPreviewPath('admin-menu')} aria-label="Menu"><AdminIcon name="menu"/></Link>:<button className="student-mobile-menu" aria-label="Menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}><AdminIcon name="menu"/></button>}
 {!preview&&onSignOut&&<button className="admin-signout" onClick={onSignOut}>{t.signOut}</button>}
 </div></header>
 {!preview&&menu&&<div className="admin-live-menu"><PreferencesControls/>{shown.map(([v,label,icon])=><div key={v}>{nav(v,label,icon,adminActive(view)===v)}</div>)}{onSignOut&&<button onClick={onSignOut}>{t.signOut}</button>}</div>}
 <main className="student-main">{children}</main>
 <nav className="student-bottom" aria-label="Mobile admin console">{(preview?[['dashboard','Home','home'],['teacher-applications','Reviews','check'],['users','Users','user'],['safety-reports','Safety','lock'],['admin-menu','More','menu']]:[['dashboard','Home','home'],['teacher-applications','Reviews','check'],...(coursesEnabled?[['live-courses','Courses','book']]:[])]).map(([v,label,icon])=><div key={v}>{nav(v as AdminView,label,icon,mobile===v)}</div>)}</nav>
 </div>;
}
export function AdminHeading({title,subtitle,back,action}:{title:string;subtitle?:string;back?:ReactNode;action?:ReactNode}){return <header className="student-heading admin-heading">{back&&<div className="student-back">{back}</div>}<div><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</div></header>;}
export function AdminAuthFrame({children}:{children:ReactNode}){usePreferences();return <div className="admin-auth"><BrandLogo/><main className="admin-auth-card">{children}</main><footer>Restricted administrative access</footer></div>;}
