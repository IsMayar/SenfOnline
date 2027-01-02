import { useEffect } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { AuthScreen, type Flow } from '@/features/auth/screens/AuthScreen';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';

const flows: Flow[] = ['sign-in', 'sign-up', 'verify-email', 'forgot-password', 'verify-recovery-token', 'reset-password'];

function Preview({ screen, theme }: { screen: Flow; theme?: string }) {
  const { setMode, mode } = usePreferences();
  useEffect(() => {
    if (theme === 'light' || theme === 'dark') {
      setMode(theme === 'light' ? 'LIGHT' : 'DARK');
      return () => setMode(mode);
    }
  // Restore the mode active when entering the preview.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, setMode]);
  return <AuthScreen key={screen} flow={screen} preview />;
}
export default function Route() {
  const { screen, theme } = useLocalSearchParams<{ screen: string; theme?: string }>();
  if (!__DEV__ || !flows.includes(screen as Flow)) return <Redirect href="/" />;
  return <Preview screen={screen as Flow} theme={theme} />;
}
