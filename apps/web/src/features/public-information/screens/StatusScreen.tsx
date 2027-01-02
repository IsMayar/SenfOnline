'use client';
import Link from 'next/link';

type Kind='success'|'not-found'|'error'|'maintenance';
const states={
 success:['Message sent','Thank you for contacting SenfOnline. Keep an eye on your email for a response.','Return to homepage','Visit help center','/help-center'],
 'not-found':['Page not found','The page may have moved or the link may be incorrect.','Back to homepage','Explore courses','/explore-courses'],
 error:['Something went wrong','We couldn’t load this page. Please try again or return to the homepage.','Try again','Back to homepage','/'],
 maintenance:['We’ll be back soon','SenfOnline is temporarily unavailable for maintenance. Please check back later.','Try again','Contact support','/contact-us'],
} as const;

export function StatusScreen({kind,retry}:{kind:Kind;retry?:()=>void}) {
 const [title,description,primary,secondary,href]=states[kind];
 return <section className={'pub-container pub-status pub-status-'+kind}>
  {kind==='not-found'?<div className="pub-status-number" aria-hidden="true">404</div>:<span className="pub-status-icon" aria-hidden="true">{kind==='success'?<span className="pub-status-check"/>:kind==='maintenance'?<span className="pub-status-clock"/>:'!'}</span>}
  <h1>{title}</h1><p>{description}</p>
  <div className="pub-status-actions">
   {kind==='error'||kind==='maintenance'?<button className="pub-button" onClick={retry??(()=>window.location.reload())}>{primary}</button>:<Link className="pub-button" href="/">{primary}</Link>}
   <Link className="pub-button pub-outline" href={href}>{secondary}</Link>
  </div>
 </section>;
}
