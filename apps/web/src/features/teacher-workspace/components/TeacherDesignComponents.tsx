'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { StudentCard,StudentIcon } from '@/features/student-workspace/components/StudentShell';
import { teacherPreviewPath,type TeacherView } from '../lib/teacher-design';
export const go=(v:TeacherView,label:ReactNode,className='')=><Link className={className} href={teacherPreviewPath(v)}>{label}</Link>;
export const btn=(v:TeacherView,label:string,outline=false)=>go(v,label,'student-btn'+(outline?' outline':''));
export function Demo({children,outline=false,disabled=false}:{children:ReactNode;outline?:boolean;disabled?:boolean}){return <button type="button" className={'student-btn'+(outline?' outline':'')} disabled={disabled} onClick={()=>window.alert('Design preview only — no real data is changed.')}>{children}</button>}
export function Tag({children,warn=false}:{children:ReactNode;warn?:boolean}){return <span className={'student-tag'+(warn?' warning':'')}>{children}</span>}
export function Section({title,action}:{title:string;action?:ReactNode}){return <div className="student-section-title"><h2>{title}</h2>{action}</div>}
export function Field({label,value,options,area=false}:{label:string;value:string;options?:string[];area?:boolean}){return <label className="student-field">{label}{area?<textarea defaultValue={value}/>:options?<select defaultValue={value}>{options.map(x=><option key={x}>{x}</option>)}</select>:<input defaultValue={value}/>}</label>}
export function Facts({rows}:{rows:readonly (readonly [string,string])[]}){return <dl className="student-facts">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
export function Notice({title,children,warn=false}:{title:string;children:ReactNode;warn?:boolean}){return <div className={'teacher-notice'+(warn?' warn':'')}><StudentIcon name={warn?'help':'check'}/><div><strong>{title}</strong><p>{children}</p></div></div>}
export function Row({title,subtitle,tag,warning=false,icon='calendar',action,detail,avatar=false}:{title:string;subtitle:string;tag?:string;warning?:boolean;icon?:string;action?:ReactNode;detail?:string;avatar?:boolean}){return <StudentCard className="teacher-row"><div className="teacher-row-leading">{avatar?<span className="student-avatar">{title.split(' ').map(x=>x[0]).slice(0,2).join('')}</span>:<StudentIcon name={icon}/>}<div><h3>{title}</h3><p>{subtitle}</p>{tag&&<Tag warn={warning}>{tag}</Tag>}{detail&&<small>{detail}</small>}</div></div>{action&&<div className="teacher-row-action">{action}</div>}</StudentCard>}
export function Stat({number,label,icon}:{number:string;label:string;icon?:string}){return <StudentCard className="student-stat"><strong>{icon&&<StudentIcon name={icon}/>} {number}</strong><p>{label}</p></StudentCard>}
export function Chart({title,values,labels}:{title:string;values:number[];labels:string[]}){return <StudentCard className="teacher-chart"><h3>{title}</h3><div>{values.map((v,i)=><div key={i}><small>{v.toLocaleString('en-US')}</small><span style={{height:(v/Math.max(...values)*69)+'%'}}/><small>{labels[i]}</small></div>)}</div></StudentCard>}
