'use client';
import { useState } from 'react';
import type { Copy } from '@senfonline/i18n';
export function PasswordField({label,name='password',newPassword=false,t}: {label:string; name?:string; newPassword?:boolean;t:Copy}) {
  const [show,setShow] = useState(false);
  return <label className="field">{label}<div className="password-wrap">
    <input name={name} type={show?'text':'password'} required maxLength={128} minLength={newPassword?15:undefined}
      autoComplete={newPassword?'new-password':'current-password'} />
    <button type="button" className="show-password" onClick={()=>setShow(!show)} aria-label={show?t.hide:t.show}>{show?t.hide:t.show}</button>
  </div></label>;
}
