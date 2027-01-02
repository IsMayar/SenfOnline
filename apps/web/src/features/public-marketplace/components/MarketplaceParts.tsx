'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { subjectStyle } from '../lib/marketplace-content';
export function MarketplaceSection({title,description,href,link,children,className=''}:{title:string;description?:string;href?:string;link?:string;children:ReactNode;className?:string}){
 return <section className={'market-section '+className}><div className="pub-container"><div className="market-section-heading"><div><h2>{title}</h2>{description&&<p>{description}</p>}</div>{href&&<Link href={href}>{link??'View all →'}</Link>}</div>{children}</div></section>;
}
export function SubjectIcon({code,name}:{code:string;name:string}){const [,symbol,,,fill,fg]=subjectStyle(code,name);return <span className="market-subject-icon" style={{backgroundColor:fill,color:fg}} aria-hidden="true">{symbol}</span>;}
export function MarketSteps({items}:{items:readonly (readonly [string,string])[]}){return <div className="market-steps">{items.map(([title,body],i)=><article key={title}><span>{i+1}</span><div><h3>{title}</h3><p>{body}</p></div></article>)}</div>;}
export function MarketCta({title,description,href,label}:{title:string;description:string;href:string;label:string}){return <div className="pub-container market-cta"><div><h2>{title}</h2><p>{description}</p></div><Link className="pub-button" href={href}>{label}</Link></div>;}
export function CourseCover({categoryCode,categoryName,subjectName}:{categoryCode:string;categoryName:string;subjectName:string}){const [,symbol,,,fill,fg]=subjectStyle(categoryCode,categoryName);return <div className="market-course-cover" style={{background:fill,color:fg}}><div><small>{categoryName.toUpperCase()}</small><strong>{subjectName}</strong></div><span aria-hidden="true">{symbol}</span></div>;}
