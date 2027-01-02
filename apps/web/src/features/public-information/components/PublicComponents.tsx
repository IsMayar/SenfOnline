import Link from 'next/link';
import type { ReactNode } from 'react';

export function Breadcrumb({trail}:{trail:readonly {label:string;href?:string}[]}) {
 return <nav aria-label="Breadcrumb" className="pub-breadcrumb"><Link href="/">Home</Link>{trail.map((item,i)=><span key={i}> / {item.href?<Link href={item.href}>{item.label}</Link>:<span aria-current={i===trail.length-1?'page':undefined}>{item.label}</span>}</span>)}</nav>;
}
export function PageHeading({title,description,trail,children}:{title:string;description:string;trail?:readonly {label:string;href?:string}[];children?:ReactNode}) {
 return <section className={'pub-hero '+(children?'pub-hero-search':'')}><div className="pub-container"><Breadcrumb trail={trail??[{label:title}]}/><h1>{title}</h1><p>{description}</p>{children}</div></section>;
}
export function InfoCard({title,description,href,label,className=''}:{title:string;description:string;href:string;label:string;className?:string}) {
 return <article className={'pub-card '+className}><h3>{title}</h3><p>{description}</p><Link href={href}>{label} →</Link></article>;
}
export function SupportLink(){return <Link className="pub-button pub-outline pub-support-link" href="/contact-us">Contact support</Link>;}
export function Notice({children,warning=false}:{children:ReactNode;warning?:boolean}) { return <div className={'pub-notice '+(warning?'pub-warning':'')}>{children}</div>; }
