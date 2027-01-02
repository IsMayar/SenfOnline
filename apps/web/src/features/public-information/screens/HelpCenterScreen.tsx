'use client';
import { useState } from 'react';
import Link from 'next/link';
import { InfoCard, PageHeading } from '../components/PublicComponents';
import { PublicSearch } from '../components/PublicSearch';
import { articles, helpTopics } from '../lib/public-content';

export function HelpCenterScreen({initialTopic=''}:{initialTopic?:string}) {
 const [query,setQuery]=useState('');
 const [topic,setTopic]=useState(initialTopic);
 const filtered=articles.filter(a=>(!topic||a.topic===topic)&&(!query||[a.title,a.linkTitle,a.description,a.introduction,...a.steps.flat()].join(' ').toLowerCase().includes(query.toLowerCase())));
 const focused=!!query||!!topic;
 const topicTitle=helpTopics.find(x=>x.slug===topic)?.title;
 return <>
  <PageHeading title="How can we help?" description="Find answers and guidance for learning or teaching." trail={[{label:'Help center'}]}><PublicSearch placeholder="Search help articles" onSearch={v=>{setTopic('');setQuery(v);}}/></PageHeading>
  <div className="pub-container pub-help-body">
   <h2>Browse help topics</h2>
   <div className="pub-help-cards">{helpTopics.map(x=><InfoCard key={x.slug} title={x.title} description={x.description} href={'/help-center?topic='+x.slug+'#help-articles'} label="View articles"/>)}</div>
   <section className="pub-articles" id="help-articles"><h2>{focused?(topicTitle??'Search results'):'Popular articles'}</h2>
    {focused&&<button className="pub-clear" onClick={()=>{setTopic('');setQuery('');}}>Show all articles</button>}
    {(focused?filtered:articles.slice(0,3)).map(a=><Link key={a.slug} href={'/help-center/'+a.slug}>{a.linkTitle}<span aria-hidden="true">→</span></Link>)}
    {focused&&!filtered.length&&<p>No matching articles. <Link href="/faq">Browse frequently asked questions</Link> or contact support.</p>}
   </section>
   <div className="pub-help-cta"><h3>Still need help?</h3><Link className="pub-button" href="/contact-us">Contact support</Link></div>
  </div>
 </>;
}
