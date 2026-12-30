'use client';
import { useSyncExternalStore } from 'react';
import { supportedLocales, isRtl, type Locale } from '@senfonline/i18n';
import { copy } from './copy';

export type Theme = 'SYSTEM' | 'LIGHT' | 'DARK';
type Preferences = { locale: Locale; theme: Theme };
const defaults: Preferences = {locale:'en',theme:'SYSTEM'};
let current = defaults;
let initialized = false;
const listeners = new Set<() => void>();
function apply(value: Preferences) {
  document.documentElement.lang = value.locale;
  document.documentElement.dir = isRtl(value.locale) ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = value.theme.toLowerCase();
}
function initial() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  try {
    const raw = JSON.parse(localStorage.getItem('senfonline.preferences') ?? '{}') as Partial<Preferences>;
    current = {locale: supportedLocales.includes(raw.locale as Locale) ? raw.locale! : 'en',
      theme: ['SYSTEM','LIGHT','DARK'].includes(raw.theme ?? '') ? raw.theme! : 'SYSTEM'};
  } catch { current = defaults; }
  apply(current);
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  initial();
  listener();
  return () => { listeners.delete(listener); };
}
export function updatePreferences(update: Partial<Preferences>) {
  initial();
  current = {...current,...update};
  try { localStorage.setItem('senfonline.preferences',JSON.stringify(current)); } catch { /* nonessential */ }
  apply(current);
  listeners.forEach(fn => fn());
}
export function usePreferences() {
  const prefs = useSyncExternalStore(subscribe,()=>current,()=>defaults);
  return {...prefs,t:copy[prefs.locale]};
}
export function PreferenceControls() {
  const {locale,theme,t} = usePreferences();
  return <div className="preferences">
    <select aria-label={t.locale} value={locale} onChange={e=>updatePreferences({locale:e.target.value as Locale})}>
      <option value="en">English</option><option value="fa-AF">دری</option><option value="ps-AF">پښتو</option><option value="ar">العربية</option>
    </select>
    <select aria-label={t.theme} value={theme} onChange={e=>updatePreferences({theme:e.target.value as Theme})}>
      <option value="SYSTEM">{t.system}</option><option value="LIGHT">{t.light}</option><option value="DARK">{t.dark}</option>
    </select>
  </div>;
}
