import Image from 'next/image';
import Link from 'next/link';
import { Breadcrumb, InfoCard } from '../components/PublicComponents';

export function AboutScreen() {
 return <>
  <section className="pub-about-hero"><div className="pub-container pub-about-grid">
   <div><Breadcrumb trail={[{label:'About us'}]}/><h1>Learning without<br/><span>borders.</span></h1><p>SenfOnline connects learners in Afghanistan and around the world with teachers through live online classes.</p><Link className="pub-button pub-about-desktop-cta" href="/explore-courses">Explore courses</Link></div>
   <Image className="pub-about-photo" src="/images/education/about-teacher.webp" alt="Teacher delivering an online class from her desk" width={812} height={522} priority/>
  </div></section>
  <div className="pub-container pub-about-body">
   <section><h2>Our mission</h2><p>Make quality live education easier to discover, in the subjects and teaching languages that suit each learner.</p></section>
   <section className="pub-about-connect"><h2>How we connect people</h2><div className="pub-two-cards">
    <InfoCard title="For students" description="Find approved teachers, book private lessons or join live group courses." href="/explore-courses" label="Explore courses"/>
    <InfoCard title="For teachers" description="Apply to teach, manage your schedule and publish live classes after admin approval." href="/become-a-teacher" label="Become a teacher"/>
   </div></section>
   <section className="pub-diverse"><h2>Built for diverse learners</h2><p>All education categories and teaching languages are welcome. The interface supports English, Dari, Pashto and Arabic.</p></section>
   <Link className="pub-button pub-about-mobile-cta" href="/explore-courses">Explore courses</Link>
  </div>
 </>;
}
