import Link from 'next/link';
import { Notice, PageHeading, SupportLink } from '../components/PublicComponents';
import { articles, helpTopics } from '../lib/public-content';

export function HelpArticleScreen({slug}:{slug:string}) {
 const article=articles.find(a=>a.slug===slug);
 if(!article)return null;
 const topic=helpTopics.find(x=>x.slug===article.topic);
 return <>
  <PageHeading title={article.title} description={article.description} trail={[{label:'Help center',href:'/help-center'},{label:topic?.title??'Help article'}]}/>
  <div className="pub-container pub-article-grid">
   <aside className="pub-sidebar pub-article-sidebar"><h2>{topic?.title}</h2><nav aria-label="Related articles">{articles.filter(a=>a.topic===article.topic).map(a=><Link href={'/help-center/'+a.slug} key={a.slug} aria-current={a.slug===slug?'page':undefined}>{a.title}</Link>)}</nav></aside>
   <article className="pub-article-content"><h2>{article.heading}</h2><p>{article.introduction}</p>
    <h2>{article.stepsHeading}</h2><ol>{article.steps.map(([title,body],i)=><li key={title}><span aria-hidden="true">{i+1}</span><div><h3>{title}</h3><p>{body}</p></div></li>)}</ol>
    <Notice>{article.notice}</Notice><SupportLink/>
   </article>
  </div>
 </>;
}
