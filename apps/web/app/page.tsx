'use client';
import Link from 'next/link';
import { Logo } from '../src/auth-shell';
import { PreferenceControls, usePreferences } from '../src/preferences';

export default function Home() {
  const {t}=usePreferences();
  return <main className="landing-foundation">
    <header className="site-header"><Logo/><PreferenceControls/><Link className="secondary" href="/sign-in">{t.signIn}</Link></header>
    <section className="landing-content"><h1>{t.browse}</h1><p>{t.tagline}</p>
      <div className="landing-actions"><Link className="primary" href="/sign-up">{t.create}</Link><Link className="secondary" href="/account">{t.account}</Link></div>
      <p className="staging-note">{t.stage}</p>
    </section>
  </main>;
}
