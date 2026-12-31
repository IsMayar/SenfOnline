import { Pressable, Text, View } from 'react-native';
import { supportedLocales } from '@senfonline/i18n';
import { Label } from '@/components/ui/Label';
import { usePreferences } from '../providers/PreferencesProvider';
export function PreferencesControls() {
  const { t, locale, setLocale, mode, setMode, colors } = usePreferences();
  const languages = ['English', 'دری', 'پښتو', 'العربية'];
  return <View style={{ gap: 8 }}>
    <Label muted>{t.locale}</Label><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{supportedLocales.map((l, i) => <Pressable key={l} accessibilityRole="button" accessibilityState={{ selected: l === locale }} onPress={() => setLocale(l)} style={{ borderWidth: 1, borderColor: l === locale ? colors.primary : colors.border, borderRadius: 8, padding: 9 }}><Text style={{ color: colors.text }}>{languages[i]}</Text></Pressable>)}</View>
    <Label muted>{t.theme}</Label><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(['SYSTEM','LIGHT','DARK'] as const).map(m => <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: m === mode }} onPress={() => setMode(m)} style={{ borderWidth: 1, borderColor: m === mode ? colors.primary : colors.border, borderRadius: 8, padding: 9 }}><Text style={{ color: colors.text }}>{t[m === 'SYSTEM' ? 'system' : m === 'LIGHT' ? 'light' : 'dark']}</Text></Pressable>)}</View>
  </View>;
}
