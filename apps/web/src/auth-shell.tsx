'use client';
import Image from 'next/image';
import Link from 'next/link';
import { PreferenceControls, usePreferences } from './preferences';

export function Logo() {
  return <Link href="/" aria-label="SenfOnline" className="brand-logo">
    <Image className="logo-light" src="/brand/logo.svg" alt="SenfOnline" width={240} height={60} priority />
    <Image className="logo-dark" src="/brand/logo-dark.svg" alt="SenfOnline" width={240} height={60} priority />
  </Link>;
}
export function AuthShell({children}: {children:React.ReactNode}) {
  const {t} = usePreferences();
  return <main className="auth-shell">
    <aside className="auth-aside">
      <Logo />
      <Link className="back" href="/"><span aria-hidden>←</span> {t.back}</Link>
      <div className="auth-promo">
        <Image src="/brand/learner.webp" alt="" width={1000} height={700} priority className="auth-photo" />
        <h2>{t.classroom}<br/><span>{t.anywhere}</span></h2><p>{t.tagline}</p>
      </div>
    </aside>
    <section className="auth-content">
      <header className="auth-tools"><PreferenceControls /></header>
      <div className="auth-form-wrap">{children}</div>
    </section>
  </main>;
}
