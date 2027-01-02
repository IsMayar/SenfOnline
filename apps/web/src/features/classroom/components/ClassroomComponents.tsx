'use client';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { classroomPath, type ClassroomView } from '../lib/classroom-design';
const paths:Record<string,ReactNode>={
 mic:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>,
 camera:<><rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 9 6-4v14l-6-4"/></>,
 share:<><rect x="3" y="3" width="18" height="14" rx="2"/><path d="M12 14V6m-4 4 4-4 4 4M8 21h8m-4-4v4"/></>,
 board:<><rect x="3" y="3" width="18" height="14" rx="2"/><path d="m7 13 4-5 3 4 3-2M9 17l-2 5m8-5 2 5"/></>,
 people:<><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
 chat:<><rect x="3" y="3" width="18" height="15" rx="2"/><path d="m6 18-1 4 5-4m-3-9h10m-10 4h7"/></>,
 record:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor"/></>,
 more:<><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/></>,
 end:<><path d="M13 4H4v16h9M10 12h12m-4-4 4 4-4 4"/></>,
 lock:<><rect x="6" y="10" width="12" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/></>,
 wifi:<><path d="M2 8a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r="1" fill="currentColor"/></>,
 check:<path d="m5 12 5 5L20 7"/>,clock:<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l5 3"/></>,close:<path d="m6 6 12 12M18 6 6 18"/>,
 hand:<><path d="M7 13V6a2 2 0 0 1 4 0v4-6a2 2 0 0 1 4 0v6-3a2 2 0 0 1 4 0v8a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-3l-3-5a2 2 0 0 1 4 0Z"/></>,
 alert:<><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v1"/></>, play:<path d="m9 5 11 7-11 7Z"/>, arrow:<path d="m9 5 7 7-7 7"/>,
};
export function Icon({name}:{name:string}){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]||paths.alert}</svg>;}
export function Action({to,children,outline=false,danger=false}:{to:ClassroomView;children:ReactNode;outline?:boolean;danger?:boolean}){return <Link className={'cl-button'+(outline?' cl-outline':'')+(danger?' cl-danger':'')} href={classroomPath(to)}>{children}</Link>;}
export function Notice({children,warning=false}:{children:ReactNode;warning?:boolean}){return <div className={'cl-notice'+(warning?' cl-warning':'')}><Icon name={warning?'alert':'check'}/><div>{children}</div></div>;}
export const participants=[['Ahmad R.','AR','ahmad'],['Laila A.','LA','laila'],['Omar K.','OK','omar'],['Sara N.','SN',''],['Bilal H.','BH','bilal'],['Mariam H.','MH','']] as const;
export function Portrait({index,off=false,muted=false,focused=false,raised=false,label,children}:{index:number;off?:boolean;muted?:boolean;focused?:boolean;raised?:boolean;label?:string;children?:ReactNode}){
 const [name,initials,img]=participants[index]!;
 return <div className={'cl-tile'+(focused?' cl-focused':'')}>{img&&!off?<Image src={'/images/education/classroom/'+img+'.webp'} alt={name} width={440} height={396}/>:<span className="cl-avatar">{initials}</span>}{raised&&<span className="cl-hand">Hand raised</span>}{muted&&<span className="cl-muted"><Icon name="mic"/><i/></span>}<span className="cl-tile-label">{label||name}</span>{children}</div>;
}
export function Facts({items}:{items:readonly (readonly [string,string])[]}){return <div className="cl-facts">{items.map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>;}
