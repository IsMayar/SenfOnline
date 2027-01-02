import Link from 'next/link';
import { Notice, PageHeading, SupportLink } from '../components/PublicComponents';
import { draftNotice, policies, sectionId } from '../lib/public-content';

export function PolicyScreen({slug}:{slug:string}) {
 const policy=policies.find(p=>p.slug===slug);
 if(!policy) return null;
 return <>
  <PageHeading title={policy.title} description={policy.description} trail={[{label:'Policies'},{label:policy.title}]}/>
  <div className="pub-container pub-policy-grid">
   <aside className="pub-sidebar pub-policy-sidebar"><h2>Policies</h2><nav aria-label="Policies">{policies.map(p=><Link key={p.slug} href={'/'+p.slug} aria-current={p.slug===slug?'page':undefined}>{p.title}</Link>)}</nav></aside>
   <article className="pub-policy-article">
    <p className="pub-mobile-policy-label">Policies / {policy.title}</p>
    <Notice warning>{draftNotice}</Notice>
    <nav className="pub-contents" aria-label="Contents"><h2>Contents</h2>{policy.sections.map(s=><a key={s.title} href={'#'+sectionId(s.title)}>{s.title}</a>)}</nav>
    <div className="pub-policy-sections">{policy.sections.map(s=><section key={s.title} id={sectionId(s.title)}><h2>{s.title}</h2><p>{s.body}</p></section>)}</div>
    <SupportLink/>
   </article>
  </div>
 </>;
}
