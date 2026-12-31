'use client';
import { courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
export function CoursePagination({offset,nextOffset,onChange}:{offset:number;nextOffset:number|null;onChange:(offset:number)=>void}){
  const {locale}=usePreferences(),c=courseCopy[locale];
  return <nav className="admin-pagination course-pagination" aria-label={c.list}>
    <button className="secondary" disabled={offset===0} onClick={()=>onChange(Math.max(0,offset-25))}>{c.previous}</button>
    <span>{c.page} {new Intl.NumberFormat(locale).format(Math.floor(offset/25)+1)}</span>
    <button className="secondary" disabled={nextOffset===null} onClick={()=>nextOffset!==null&&onChange(nextOffset)}>{c.next}</button>
  </nav>;
}
