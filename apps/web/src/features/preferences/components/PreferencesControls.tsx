'use client';
import type { Locale } from '@senfonline/i18n';
import { updatePreferences, usePreferences, type Theme } from '../state/preferences-store';
export function PreferencesControls() {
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
