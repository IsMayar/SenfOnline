import { createContext, useContext, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { themes } from '@senfonline/design-tokens';
import { copy, isRtl, type Locale } from '@senfonline/i18n';

type Mode = 'SYSTEM' | 'LIGHT' | 'DARK';
const Context = createContext({ locale: 'en' as Locale, setLocale: (_: Locale) => {}, mode: 'SYSTEM' as Mode, setMode: (_: Mode) => {} });
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en');
  const [mode, setMode] = useState<Mode>('SYSTEM');
  return <Context.Provider value={{ locale, setLocale, mode, setMode }}>{children}</Context.Provider>;
}
export function usePreferences() {
  const prefs = useContext(Context);
  const scheme = useColorScheme();
  const dark = prefs.mode === 'DARK' || (prefs.mode === 'SYSTEM' && scheme === 'dark');
  return { ...prefs, t: copy[prefs.locale], rtl: isRtl(prefs.locale), colors: themes[dark ? 'dark' : 'light'], dark };
}
