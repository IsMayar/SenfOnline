'use client';
import { useSyncExternalStore } from 'react';
import { supportedLocales, isRtl, copy, type Locale } from '@senfonline/i18n';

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
