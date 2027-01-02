'use client';
import { useState } from 'react';
import type { Copy } from '@senfonline/i18n';
export function PasswordField({label,name='password',newPassword=false,t,placeholder}: {label:string; name?:string; newPassword?:boolean;t:Copy;placeholder?:string}) {
  const [show,setShow] = useState(false);
  return <div className="field"><label htmlFor={'password-'+name}>{label}</label><div className="password-wrap">
    <input id={'password-'+name} name={name} type={show?'text':'password'} required maxLength={128} minLength={newPassword?15:undefined}
      autoComplete={newPassword?'new-password':'current-password'} placeholder={placeholder}/>
    <button type="button" className="show-password" onClick={()=>setShow(!show)} aria-label={(show?t.hide:t.show)+' '+label} aria-pressed={show}>{show?t.hide:t.show}</button>
  </div></div>;
}
