'use client';
import { useState } from 'react';
import { InfoCard, Notice, PageHeading } from '../components/PublicComponents';
import { helpTopics } from '../lib/public-content';

export function ContactScreen() {
 const [unavailable,setUnavailable]=useState(false);
 return <>
  <PageHeading title="Contact us" description="Tell us what you need help with. We’ll route your message to the appropriate support team."/>
  <div className="pub-container pub-contact-grid">
   <form className="pub-contact-form" onSubmit={e=>{e.preventDefault();setUnavailable(true);}}>
    <h2>Send a message</h2>
    <label>Full name<input required autoComplete="name" maxLength={120} placeholder="Enter your name"/></label>
    <label>Email address<input required type="email" autoComplete="email" maxLength={254} placeholder="you@example.com"/></label>
    <label>Topic<select required defaultValue=""><option value="" disabled>Select a topic</option>{helpTopics.map(x=><option key={x.slug}>{x.title}</option>)}<option>Other</option></select></label>
    <label>Message<textarea required maxLength={3000} placeholder="Tell us how we can help."/></label>
    <Notice>Please do not include passwords, payment card details or private learner information.</Notice>
    {unavailable&&<p className="pub-warning pub-notice" role="alert">Support delivery is not configured yet. Your message has not been sent or stored.</p>}
    <button className="pub-button" type="submit">Send message</button>
   </form>
   <aside className="pub-contact-aside">
    <InfoCard title="Help center" description="Find answers about accounts, live classes, booking and teaching." href="/help-center" label="Visit help center"/>
    <InfoCard title="Frequently asked questions" description="Read answers to the most common questions about SenfOnline." href="/faq" label="View FAQs"/>
    <InfoCard title="Safety concerns" description="Use the support form and select a safety or conduct topic." href="/community-guidelines" label="Community guidelines"/>
   </aside>
   <InfoCard className="pub-contact-mobile" title="Need a quick answer?" description="Browse common questions and step-by-step help." href="/help-center" label="Visit help center"/>
  </div>
 </>;
}
