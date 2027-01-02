'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { updatePreferences, usePreferences, type Theme } from '@/features/preferences/state/preferences-store';
import type { Locale } from '@senfonline/i18n';

const nav = [['Home','/'],['Explore courses','/explore-courses'],['Find teachers','/find-teachers'],['Subjects','/subject-categories']];
const groups = [
 ['Learn',nav.slice(1)],
 ['Teach',[['Become a teacher','/become-a-teacher'],['Teacher help','/help-center?topic=teaching']]],
 ['Support',[['About us','/about-us'],['Contact us','/contact-us'],['Help center','/help-center'],['FAQ','/faq']]],
 ['Policies',[['Privacy policy','/privacy-policy'],['Terms of service','/terms-of-service'],['Community guidelines','/community-guidelines'],['Cancellation & refunds','/cancellation-refunds']]],
] as const;
const languages = [['English','en','EN'],['Dari','fa-AF','دری'],['Pashto','ps-AF','پښتو'],['Arabic','ar','عربي']] as const;

function LanguageLinks() {
 return <>{languages.map(([label,value],i)=><span key={value}>{i>0&&' · '}<button type="button" onClick={()=>updatePreferences({locale:value})}>{label}</button></span>)}</>;
}
function Links({items}:{items:readonly (readonly string[])[]}) {
 return <>{items.map(([label,href])=><Link key={href} href={href}>{label}</Link>)}</>;
}

export function PublicFooter() {
 return <footer className="pub-footer">
   <div className="pub-container">
    <div className="pub-footer-grid">
     <div className="pub-footer-brand"><BrandLogo/><p>Learning, wherever you are.</p></div>
     {groups.map(([title,items])=><div key={title}><h2>{title}</h2><Links items={items}/></div>)}
    </div>
    <div className="pub-footer-mobile"><BrandLogo/>
     <p><Link href="/explore-courses">Explore courses</Link> · <Link href="/find-teachers">Find teachers</Link> · <Link href="/subject-categories">Subjects</Link></p>
     <p><Link href="/about-us">About us</Link> · <Link href="/contact-us">Contact us</Link> · <Link href="/help-center">Help center</Link> · <Link href="/faq">FAQ</Link></p>
     <p><Link href="/privacy-policy">Privacy</Link> · <Link href="/terms-of-service">Terms</Link> · <Link href="/community-guidelines">Guidelines</Link> · <Link href="/cancellation-refunds">Refunds</Link></p>
     <p><LanguageLinks/></p>
    </div>
    <div className="pub-footer-bottom"><span>© 2026 SenfOnline</span><span className="pub-footer-languages"><LanguageLinks/></span></div>
   </div>
 </footer>;
}

export function PublicShell({children,marketplace=false,active}:{children:ReactNode;marketplace?:boolean;active?:string}) {
 const {locale,theme,t}=usePreferences();
 return <div className={'pub-shell'+(marketplace?' market-shell':'')} lang="en" dir="ltr">
  <header className="pub-header"><div className="pub-container pub-header-row">
   <BrandLogo/>
   <nav aria-label="Main navigation" className="pub-desktop-nav">{nav.map(([label,href])=><Link key={href} href={href} aria-current={active===href?'page':undefined}>{label}</Link>)}</nav>
   <div className="pub-header-actions">
    <details className="pub-preferences"><summary aria-label={t.locale+' / '+t.theme}>{languages.find(x=>x[1]===locale)?.[2]??'EN'}<span className="pub-desktop-chevron"> ⌄</span></summary>
     <div className="pub-menu"><label>{t.locale}<select value={locale} onChange={e=>updatePreferences({locale:e.target.value as Locale})}>{languages.map(([label,value])=><option value={value} key={value}>{label}</option>)}</select></label>
      <label>{t.theme}<select value={theme} onChange={e=>updatePreferences({theme:e.target.value as Theme})}><option value="SYSTEM">{t.system}</option><option value="LIGHT">{t.light}</option><option value="DARK">{t.dark}</option></select></label>{marketplace&&<Link href="/account">{t.account}</Link>}</div>
    </details>
    <Link className="pub-sign-in" href="/sign-in">Sign in</Link><Link className="pub-button pub-get-started" href="/sign-up">Get started</Link>
    <details className="pub-mobile-menu"><summary aria-label="Open navigation"><span className="pub-hamburger" aria-hidden="true"/></summary><nav className="pub-menu" aria-label="Mobile navigation"><Links items={nav}/><Link href="/sign-in">Sign in</Link><Link href="/sign-up">Get started</Link>{marketplace&&<Link href="/account">{t.account}</Link>}</nav></details>
   </div>
  </div></header>
  <main className="pub-main">{children}</main>{marketplace?<MarketplaceFooter/>:<PublicFooter/>}
 </div>;
}

function MarketplaceFooter(){
 return <footer className="pub-footer market-footer"><div className="pub-container"><div className="pub-footer-grid"><div className="pub-footer-brand"><BrandLogo/><p>Learning, wherever you are.</p></div><div><h2>Learn</h2><Links items={nav.slice(1)}/></div><div><h2>Teach</h2><Links items={groups[1][1]}/></div><div><h2>Company</h2><Links items={[[ 'About us','/about-us'],['Help center','/help-center'],['Privacy & terms','/privacy-policy']]}/></div></div><div className="pub-footer-mobile"><BrandLogo/><p><Links items={[[ 'Explore courses','/explore-courses'],['Find teachers','/find-teachers'],['Help center','/help-center']]}/></p><p><LanguageLinks/></p></div><div className="pub-footer-bottom"><span>© 2026 SenfOnline</span><span className="pub-footer-languages"><LanguageLinks/></span><Link className="market-mobile-policy" href="/privacy-policy">Privacy & terms</Link></div></div></footer>;
}
