'use client';
import Link from 'next/link';
import Image from 'next/image';
import { PublicShell } from '@/features/public-information/components/PublicShell';
import { Breadcrumb } from '@/features/public-information/components/PublicComponents';
import { MarketCta,MarketSteps,MarketplaceSection } from '@/features/public-marketplace/components/MarketplaceParts';
import { teacherBenefits,teacherSteps,teacherQuestions } from '@/features/public-marketplace/lib/marketplace-content';

export function BecomeTeacherScreen(){
 return <PublicShell marketplace>
 <section className="market-home-hero market-teach-hero"><div className="pub-container market-home-hero-grid">
 <div className="market-home-copy"><Breadcrumb trail={[{label:'Become a teacher'}]}/><h1>Share what you know.<br/><em>Teach online.</em></h1><p>Connect with students in Afghanistan and around the world. Teach live private lessons and group courses in the subjects you know best.</p><div className="market-teach-actions"><Link className="pub-button" href="/account/teacher-application">Apply to teach</Link><Link href="/sign-in">Already have an account? Sign in</Link></div><p className="market-approval-note">Teacher applications require admin approval.</p></div>
 <div className="market-hero-image"><Image src="/images/education/about-teacher.webp" width={1200} height={800} priority alt="Teacher leading an online lesson"/></div>
 </div></section>
 <MarketplaceSection title="Why teach with SenfOnline?" className="market-benefits"><div className="market-benefit-grid">{teacherBenefits.map(([title,body])=><article className="market-category-card" key={title}><span className="market-check">✓</span><h3>{title}</h3><p>{body}</p></article>)}</div></MarketplaceSection>
 <MarketplaceSection title="How to become a teacher" className="market-teach-steps"><MarketSteps items={teacherSteps}/></MarketplaceSection>
 <section className="pub-container market-commission"><div><h2>A simple commission model</h2><strong className="market-percent">15%</strong><h3>Platform commission on each purchase</h3><p>Your share is 85% after the SenfOnline commission alone. Payment and payout methods will be confirmed before launch.</p></div><article className="market-commission-example"><h3>Example purchase</h3><strong>1,000 AFN</strong><p>Total amount paid by student</p><div className="market-commission-bar" aria-label="85 percent teacher share, 15 percent platform commission"/><dl><dt>Teacher share (85%)</dt><dd>850 AFN</dd><dt>Platform commission (15%)</dt><dd>150 AFN</dd></dl><p>Illustrative calculation before any other applicable fees, taxes, refunds or adjustments.</p></article></section>
 <MarketplaceSection title="Frequently asked questions" className="market-teacher-faq">{teacherQuestions.map(([title,body])=><article key={title}><h3>{title}</h3><p>{body}</p></article>)}</MarketplaceSection>
 <MarketCta title="Start your teaching journey." description="Create an account and submit your teacher application." href="/account/teacher-application" label="Apply to teach"/>
 </PublicShell>;
}
