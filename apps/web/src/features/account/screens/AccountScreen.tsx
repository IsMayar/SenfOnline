'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { teacherCopy, teacherAdminCopy, courseCopy, discoveryCopy } from '@senfonline/i18n';
import { auth, WebApiError, type Account, type Profile, type Session } from '@/lib/api/web-api-client';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { errorMessage } from '@/lib/api/api-error-message';
import { PasswordField } from '@/features/auth/components/PasswordField';
import { TeacherAccountWorkspace } from '@/features/teacher-workspace/screens/TeacherAccountWorkspaceScreen';
import { type TeacherView } from '@/features/teacher-workspace/lib/teacher-design';
import { StudentAccountWorkspace } from '@/features/student-workspace/screens/StudentAccountWorkspaceScreen';
import { StudentCard } from '@/features/student-workspace/components/StudentShell';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { updatePreferences, usePreferences } from '@/features/preferences/state/preferences-store';

export function AccountScreen({teacherEnabled=false,teacherAdminEnabled=false,coursesEnabled=false,courseAdminEnabled=false,discoveryEnabled=false,initialTeacherView='dashboard'}: {initialTeacherView?:TeacherView;teacherEnabled?:boolean;teacherAdminEnabled?:boolean;coursesEnabled?:boolean;courseAdminEnabled?:boolean;discoveryEnabled?:boolean}) {
  const router=useRouter();
  const {t,locale}=usePreferences();
  const [account,setAccount]=useState<Account|null>(null),[profile,setProfile]=useState<Profile|null>(null);
  const [sessions,setSessions]=useState<Session[]|null>(null),[failed,setFailed]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let cancelled=false;
    async function load() {
      try {
        const user=await auth.getAccount();
        if(cancelled)return;
        setAccount(user);
        const [p,s]=await Promise.allSettled([auth.profile(),auth.sessions()]);
        if(cancelled)return;
        if(p.status==='fulfilled'){setProfile(p.value);updatePreferences({locale:p.value.locale,theme:p.value.theme});}
        if(s.status==='fulfilled')setSessions(s.value.items);
      } catch(e) {
        if(cancelled)return;
        if(e instanceof WebApiError&&e.status===401)router.replace('/sign-in');
        else setFailed(true);
      }
    }
    void load();
    return()=>{cancelled=true;};
  },[router,attempt]);
  async function run(task:()=>Promise<void>) {
    if(busy)return;
    setBusy(true);setError('');setMessage('');
    try{await task();}catch(e){
      if(e instanceof WebApiError&&e.status===401){router.replace('/sign-in');return;}
      setError(errorMessage(e,t));
    }finally{setBusy(false);}
  }
  function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(!profile)return;
    const data=new FormData(e.currentTarget);
    const next={displayName:String(data.get('displayName')??''),locale:String(data.get('locale')) as Profile['locale'],
      timeZone:String(data.get('timeZone')),theme:String(data.get('theme')) as Profile['theme'],version:profile.version};
    void run(async()=>{const saved=await auth.updateProfile(next);setProfile(saved);updatePreferences({locale:saved.locale,theme:saved.theme});setMessage(t.saved);});
  }
  // Reuse real identity forms in both workspaces; admin entry points stay separate.
  if(account&&!account.roles.includes('ADMIN')&&(account.roles.includes('TEACHER')||account.roles.includes('STUDENT'))){
    const profileForm=profile?<form key={profile.version} onSubmit={save}><fieldset disabled={busy}>
      <label className="student-field">{t.name}<input name="displayName" defaultValue={profile.displayName} required maxLength={120}/></label>
      <label className="student-field">{t.timeZone}<input name="timeZone" defaultValue={profile.timeZone} maxLength={64} required dir="ltr"/></label>
      <input type="hidden" name="locale" value={profile.locale}/><input type="hidden" name="theme" value={profile.theme}/>
      <button className="student-btn" type="submit">{busy?t.busy:t.save}</button></fieldset></form>:<p>{t.unavailable}</p>;
    const preferencesForm=profile?<form key={profile.version} onSubmit={save}><fieldset disabled={busy}>
      <input type="hidden" name="displayName" value={profile.displayName}/>
      <label className="student-field">{t.locale}<select name="locale" defaultValue={profile.locale}><option value="en">English</option><option value="fa-AF">دری</option><option value="ps-AF">پښتو</option><option value="ar">العربية</option></select></label>
      <label className="student-field">{t.timeZone}<input name="timeZone" defaultValue={profile.timeZone} maxLength={64} required dir="ltr"/></label>
      <label className="student-field">{t.theme}<select name="theme" defaultValue={profile.theme}><option value="SYSTEM">{t.system}</option><option value="LIGHT">{t.light}</option><option value="DARK">{t.dark}</option></select></label>
      <button className="student-btn" type="submit">{busy?t.busy:t.save}</button></fieldset></form>:<p>{t.unavailable}</p>;
    const securityForm=<div className="student-stack"><StudentCard><details><summary>{t.changePassword}</summary><form className="auth-form" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);const next=String(data.get('newPassword')??'');if(next!==String(data.get('confirm')??'')){setError(t.mismatch);return;}void run(async()=>{await auth.changePassword(String(data.get('current')??''),next);router.replace('/sign-in');});}}><fieldset disabled={busy}><PasswordField name="current" label={t.currentPassword} t={t}/><PasswordField name="newPassword" label={t.newPassword} newPassword t={t}/><PasswordField name="confirm" label={t.confirm} newPassword t={t}/><button className="student-btn" type="submit">{t.changePassword}</button></fieldset></form></details></StudentCard><StudentCard><h3>{t.sessions}</h3>{sessions===null?<p>{t.unavailable}</p>:sessions.length===0?<p>{t.noSessions}</p>:<ul className="session-list">{sessions.map(s=><li key={s.id}><div><strong>{s.deviceLabel||t.session}</strong>{s.currentSession&&<span className="current">{t.current}</span>}<small>{new Date(s.createdAt).toLocaleString(locale)}</small></div><button className="text-button" disabled={busy} onClick={()=>void run(async()=>{await auth.revoke(s.id);if(s.currentSession){router.replace('/sign-in');return;}setSessions((await auth.sessions()).items);setMessage(t.signedOut);})}>{t.revoke}</button></li>)}</ul>}</StudentCard><StudentCard><Link href="/privacy-policy">Privacy and recording</Link></StudentCard><StudentCard><button type="button" className="student-btn outline" disabled={busy} onClick={()=>void run(async()=>{await auth.logout();router.replace('/sign-in');})}>{t.signOut}</button></StudentCard></div>;
    if(account.roles.includes('TEACHER'))return <TeacherAccountWorkspace key={initialTeacherView} initialView={initialTeacherView} name={account.displayName} timeZone={profile?.timeZone??account.timeZone} coursesEnabled={coursesEnabled} profile={profileForm} preferences={preferencesForm} security={securityForm} teacherEntry={teacherEnabled?<StudentCard className="student-spaced"><h3>{teacherCopy[locale].title}</h3><Link href="/account/teacher-application">{teacherCopy[locale].continue}</Link></StudentCard>:null} busy={busy} error={error} message={message} onSignOut={()=>void run(async()=>{await auth.logout();router.replace('/sign-in');})}/>;
    return <StudentAccountWorkspace name={account.displayName} timeZone={profile?.timeZone??account.timeZone} discoveryEnabled={discoveryEnabled} profile={profileForm} preferences={preferencesForm} security={securityForm} teacherEntry={teacherEnabled?<StudentCard className="student-spaced"><h3>{teacherCopy[locale].title}</h3><p>{teacherCopy[locale].subtitle}</p><Link className="student-btn outline" href="/account/teacher-application">{teacherCopy[locale].continue}</Link></StudentCard>:null} busy={busy} error={error} message={message} onSignOut={()=>void run(async()=>{await auth.logout();router.replace('/sign-in');})}/>;
  }
  return <main className="account-shell">
    <header className="site-header"><BrandLogo/><PreferencesControls/><button type="button" className="secondary" disabled={busy} onClick={()=>void run(async()=>{await auth.logout();router.replace('/sign-in');})}>{t.signOut}</button></header>
    {!account?<section className="account-loading" role="status">{failed?<><p>{t.unavailable}</p><button className="secondary" onClick={()=>{setFailed(false);setAttempt(attempt+1);}}>{t.retry}</button></>:t.checking}</section>:
    <div className="account-content">
      <header><h1>{t.account}</h1><p>{account.displayName} · {t.pending}</p></header>
      {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}
      {teacherEnabled&&<section className="panel teacher-account-entry"><div><h2>{teacherCopy[locale].title}</h2><p>{teacherCopy[locale].subtitle}</p></div><Link className="primary" href="/account/teacher-application">{teacherCopy[locale].continue}</Link></section>}
      {teacherAdminEnabled&&account.roles.includes('ADMIN')&&<section className="panel teacher-account-entry"><h2>{teacherAdminCopy[locale].title}</h2><Link className="primary" href="/admin/teacher-applications">{teacherAdminCopy[locale].queue}</Link></section>}
      {coursesEnabled&&account.roles.includes('TEACHER')&&<section className="panel teacher-account-entry"><div><h2>{courseCopy[locale].title}</h2><p>{courseCopy[locale].subtitle}</p></div><Link className="primary" href="/account/courses">{courseCopy[locale].list}</Link></section>}
      {courseAdminEnabled&&account.roles.includes('ADMIN')&&<section className="panel teacher-account-entry"><div><h2>{courseCopy[locale].adminTitle}</h2><p>{courseCopy[locale].adminSubtitle}</p></div><Link className="primary" href="/admin/courses">{courseCopy[locale].review}</Link></section>}
      {discoveryEnabled&&<section className="panel teacher-account-entry"><div><h2>{discoveryCopy[locale].courses}</h2><p>{discoveryCopy[locale].courseIntro}</p></div><div className="discovery-actions"><Link className="primary" href="/explore-courses">{discoveryCopy[locale].courses}</Link><Link className="secondary" href="/find-teachers">{discoveryCopy[locale].teachers}</Link></div></section>}
      <div className="account-grid">
        <section className="panel"><h2>{t.profile}</h2>
          {profile?<form className="auth-form" key={profile.version} onSubmit={save}><fieldset disabled={busy}>
            <label className="field">{t.name}<input name="displayName" defaultValue={profile.displayName} required maxLength={120}/></label>
            <label className="field">{t.locale}<select name="locale" defaultValue={profile.locale}><option value="en">English</option><option value="fa-AF">دری</option><option value="ps-AF">پښتو</option><option value="ar">العربية</option></select></label>
            <label className="field">{t.timeZone}<input name="timeZone" defaultValue={profile.timeZone} maxLength={64} required dir="ltr"/></label>
            <label className="field">{t.theme}<select name="theme" defaultValue={profile.theme}><option value="SYSTEM">{t.system}</option><option value="LIGHT">{t.light}</option><option value="DARK">{t.dark}</option></select></label>
            <button className="primary" type="submit">{busy?t.busy:t.save}</button>
          </fieldset></form>:<p>{t.unavailable}</p>}
        </section>
        <section className="panel"><h2>{t.security}</h2>
          <form className="auth-form" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);const next=String(data.get('newPassword')??'');
            if(next!==String(data.get('confirm')??'')){setError(t.mismatch);return;}
            void run(async()=>{await auth.changePassword(String(data.get('current')??''),next);router.replace('/sign-in');});}}>
            <fieldset disabled={busy}><PasswordField name="current" label={t.currentPassword} t={t}/>
              <PasswordField name="newPassword" label={t.newPassword} newPassword t={t}/>
              <PasswordField name="confirm" label={t.confirm} newPassword t={t}/>
              <button className="secondary" type="submit">{t.changePassword}</button>
            </fieldset>
          </form>
          <h3>{t.sessions}</h3>
          {sessions===null?<p>{t.unavailable}</p>:sessions.length===0?<p>{t.noSessions}</p>:<ul className="session-list">
            {sessions.map(s=><li key={s.id}><div><strong>{s.deviceLabel||t.session}</strong>{s.currentSession&&<span className="current">{t.current}</span>}<small>{new Date(s.createdAt).toLocaleString(locale)}</small></div><button className="text-button" disabled={busy} onClick={()=>void run(async()=>{await auth.revoke(s.id);if(s.currentSession){router.replace('/sign-in');return;}setSessions((await auth.sessions()).items);setMessage(t.signedOut);})}>{t.revoke}</button></li>)}
          </ul>}
        </section>
      </div>
      <Link href="/">{t.back}</Link>
    </div>}
  </main>;
}
