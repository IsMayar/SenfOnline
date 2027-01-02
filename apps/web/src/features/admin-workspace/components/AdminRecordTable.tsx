'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
export type AdminRecord={id:string;title:string;metadata:string[];status:ReactNode;href:string};
export function AdminRecordTable({headers,rows,action,footer}:{headers:string[];rows:AdminRecord[];action:string;footer?:ReactNode}){
 return <div className="admin-table"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}<th><span className="student-sr">{action}</span></th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td dir="auto">{r.title}</td>{r.metadata.map((m,i)=><td key={i}>{m}</td>)}<td>{r.status}</td><td><Link href={r.href}>{action} →</Link></td></tr>)}</tbody></table>
 <div className="admin-mobile-records">{rows.map(r=><section className="student-card" key={r.id}><h3 dir="auto">{r.title}</h3>{r.metadata.map((m,i)=><p key={i}>{m}</p>)}<div>{r.status}<Link href={r.href}>{action} →</Link></div></section>)}</div>{footer&&<div className="admin-table-footer">{footer}</div>}</div>;
}
