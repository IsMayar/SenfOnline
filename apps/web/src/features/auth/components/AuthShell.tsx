'use client';

import Image from 'next/image';
import Link from 'next/link';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { authDesignCopy } from '../lib/auth-design-copy';

type Props = { children: React.ReactNode; compact?: boolean; teacher?: boolean; step?: number };
export function AuthShell({children,compact=false,teacher=false,step}: Props) {
  const {t,locale}=usePreferences(), c=authDesignCopy[locale];
  return <main className={'auth-shell auth-reference'+(compact?' auth-compact':'')+(step?' auth-application':'')}>
    <aside className="auth-aside">
      <div className="auth-brand-row"><BrandLogo/><div className="auth-mobile-tools"><AuthPreferences/></div></div>
      <Link className="back" href="/"><span aria-hidden>←</span> {t.back}</Link>
      {step ? <div className="auth-application-aside">
        <h2>{c.teachWith}</h2><p>{c.applicationIntro}</p>
        <ol>{[c.teachingProfile,c.background,c.review,c.adminReview].map((label,i)=><li key={label} aria-current={step===i+1?'step':undefined} className={step===i+1?'active':step>i+1?'done':''}><span aria-hidden>{step>i+1?'✓':i+1}</span>{label}</li>)}</ol>
        <p className="auth-application-foot">{c.approvalReminder}</p>
      </div> : <div className="auth-promo">
        <Image src={teacher?'/images/education/about-teacher.webp':'/images/education/learner.webp'} alt="" width={1024} height={724} priority className="auth-photo"/>
        <h2>{t.classroom}<br/><span>{t.anywhere}</span></h2><p>{t.tagline}</p>
      </div>}
    </aside>
    <section className="auth-content">
      <header className="auth-tools"><AuthPreferences/></header>
      <div className="auth-form-wrap">{children}</div>
      <footer className="auth-footer"><Link href="/privacy-policy">{c.privacy}</Link><span aria-hidden>·</span><Link href="/terms-of-service">{c.terms}</Link><span aria-hidden>·</span><Link href="/help-center">{c.help}</Link></footer>
    </section>
  </main>;
}
function AuthPreferences(){
  const {locale,t}=usePreferences();
  return <details className="auth-preferences"><summary aria-label={t.locale+' / '+t.theme}>{locale==='en'?'EN':locale==='fa-AF'?'DA':locale==='ps-AF'?'PS':'AR'} <span aria-hidden>⌄</span></summary><div className="auth-preferences-menu"><PreferencesControls/></div></details>;
}
export function AuthHeading({title,description}:{title:string;description:string}){
  return <div className="form-heading"><h1>{title}</h1><p>{description}</p></div>;
}
export function AuthProgress({step}:{step:1|2|3}){
  const {locale}=usePreferences();
  return <div className="auth-progress"><div className="auth-progress-bars" aria-hidden>{[1,2,3].map(n=><span key={n} className={n<=step?'filled':''}/>)}</div><span>{authDesignCopy[locale].step.replace('{n}',String(step))}</span></div>;
}
