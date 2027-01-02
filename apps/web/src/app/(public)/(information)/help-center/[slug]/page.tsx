import { notFound } from 'next/navigation';
import { articles } from '@/features/public-information/lib/public-content';
import { HelpArticleScreen } from '@/features/public-information/screens/HelpArticleScreen';
export function generateStaticParams(){return articles.map(a=>({slug:a.slug}));}
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;if(!articles.some(a=>a.slug===slug))notFound();return <HelpArticleScreen slug={slug}/>;}
