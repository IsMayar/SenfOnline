'use client';
import { useState } from 'react';
import { PageHeading } from '../components/PublicComponents';
import { PublicSearch } from '../components/PublicSearch';
import { faqItems } from '../lib/public-content';

const topics=[['all','All questions','All'],['students','Students','Students'],['teachers','Teachers','Teachers'],['payments','Payments','Payments']] as const;
export function FaqScreen(){
 const [query,setQuery]=useState(''),[topic,setTopic]=useState<string>('all');
 const [closed,setClosed]=useState<Set<string>>(new Set());
 const visible=faqItems.filter(x=>(topic==='all'||x.topics.some(t=>t===topic))&&[x.question,x.answer].join(' ').toLowerCase().includes(query.toLowerCase()));
 return <>
  <PageHeading title="Frequently asked questions" description="Answers for students and teachers." trail={[{label:'Help center',href:'/help-center'},{label:'FAQs'}]}><PublicSearch placeholder="Search questions" onSearch={setQuery}/></PageHeading>
  <div className="pub-container pub-faq-grid">
   <aside className="pub-faq-topics"><h2>Topics</h2><div>{topics.map(([id,label,short])=><button type="button" key={id} aria-pressed={topic===id} onClick={()=>setTopic(id)}><span className="pub-topic-full">{label}</span><span className="pub-topic-short">{short}</span></button>)}</div></aside>
   <section className="pub-faq-list" aria-label="Questions">
    {visible.map(x=><div className="pub-faq-item" key={x.question}><h3><button aria-expanded={!closed.has(x.question)} onClick={()=>setClosed(prev=>{const next=new Set(prev);if(next.has(x.question))next.delete(x.question);else next.add(x.question);return next;})}>{x.question}<span aria-hidden="true">{closed.has(x.question)?'+':'−'}</span></button></h3>{!closed.has(x.question)&&<p>{x.answer}</p>}</div>)}
    {!visible.length&&<p>No questions match your search.</p>}
   </section>
  </div>
 </>;
}
