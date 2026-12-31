import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
export function Label({ children, heading = false, muted = false }: { children: ReactNode; heading?: boolean; muted?: boolean }) {
  const { colors, rtl } = usePreferences();
  return <Text accessibilityRole={heading ? 'header' : undefined} style={{ color: muted ? colors.secondaryText : colors.text, fontSize: heading ? 28 : 15, fontWeight: heading ? '700' : '400', textAlign: rtl ? 'right' : 'left', lineHeight: heading ? 38 : 23 }}>{children}</Text>;
}
