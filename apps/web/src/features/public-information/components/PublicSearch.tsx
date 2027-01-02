'use client';
import { useState } from 'react';

export function PublicSearch({placeholder,onSearch,initial=''}:{placeholder:string;onSearch:(value:string)=>void;initial?:string}) {
 const [value,setValue]=useState(initial);
 return <form className="pub-search" role="search" onSubmit={e=>{e.preventDefault();onSearch(value.trim());}}>
  <span className="pub-search-icon" aria-hidden="true"/>
  <input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>{setValue(e.target.value);if(!e.target.value)onSearch('');}} maxLength={120}/>
  <button className="pub-button" type="submit">Search</button>
 </form>;
}
