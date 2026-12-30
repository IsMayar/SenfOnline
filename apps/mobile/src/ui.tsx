import { createContext, useContext, useState, type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, useColorScheme, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { themes } from '@senfonline/design-tokens';
import { copy, isRtl, supportedLocales, type Locale } from '@senfonline/i18n';
import { NativeAuthError } from '@senfonline/api-client';

type Mode = 'SYSTEM' | 'LIGHT' | 'DARK';
const Context = createContext({ locale: 'en' as Locale, setLocale: (_: Locale) => {}, mode: 'SYSTEM' as Mode, setMode: (_: Mode) => {} });
export function Preferences({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en');
  const [mode, setMode] = useState<Mode>('SYSTEM');
  return <Context.Provider value={{ locale, setLocale, mode, setMode }}>{children}</Context.Provider>;
}
export function useUI() {
  const prefs = useContext(Context);
  const scheme = useColorScheme();
  const dark = prefs.mode === 'DARK' || (prefs.mode === 'SYSTEM' && scheme === 'dark');
  return { ...prefs, t: copy[prefs.locale], rtl: isRtl(prefs.locale), colors: themes[dark ? 'dark' : 'light'], dark };
}
export function Label({ children, heading = false, muted = false }: { children: ReactNode; heading?: boolean; muted?: boolean }) {
  const { colors, rtl } = useUI();
  return <Text accessibilityRole={heading ? 'header' : undefined} style={{ color: muted ? colors.secondaryText : colors.text, fontSize: heading ? 28 : 15, fontWeight: heading ? '700' : '400', textAlign: rtl ? 'right' : 'left', lineHeight: heading ? 38 : 23 }}>{children}</Text>;
}
export function Button({ title, onPress, secondary = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  const { colors, dark } = useUI();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ minHeight: 48, borderRadius: 12, backgroundColor: secondary ? colors.surface : colors.primary, borderWidth: 1, borderColor: secondary ? colors.border : colors.primary, justifyContent: 'center', padding: 12, opacity: disabled ? 0.5 : 1 }}>
    <Text style={{ color: secondary ? colors.primary : dark ? '#102A43' : '#FFFFFF', fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
  </Pressable>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { colors, rtl } = useUI();
  return <View style={{ gap: 6 }}><Label>{label}</Label><TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.secondaryText} style={{ color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, minHeight: 48, fontSize: 16, textAlign: rtl && props.keyboardType !== 'email-address' && !props.secureTextEntry ? 'right' : 'left' }} /></View>;
}
export function PreferencesControls() {
  const { t, locale, setLocale, mode, setMode, colors } = useUI();
  const languages = ['English', 'دری', 'پښتو', 'العربية'];
  return <View style={{ gap: 8 }}>
    <Label muted>{t.locale}</Label><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{supportedLocales.map((l, i) => <Pressable key={l} accessibilityRole="button" accessibilityState={{ selected: l === locale }} onPress={() => setLocale(l)} style={{ borderWidth: 1, borderColor: l === locale ? colors.primary : colors.border, borderRadius: 8, padding: 9 }}><Text style={{ color: colors.text }}>{languages[i]}</Text></Pressable>)}</View>
    <Label muted>{t.theme}</Label><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(['SYSTEM','LIGHT','DARK'] as const).map(m => <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: m === mode }} onPress={() => setMode(m)} style={{ borderWidth: 1, borderColor: m === mode ? colors.primary : colors.border, borderRadius: 8, padding: 9 }}><Text style={{ color: colors.text }}>{t[m === 'SYSTEM' ? 'system' : m === 'LIGHT' ? 'light' : 'dark']}</Text></Pressable>)}</View>
  </View>;
}
export function Screen({ children }: { children: ReactNode }) {
  const { colors, rtl, t } = useUI();
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 18, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}><Image source={require('../assets/symbol.png')} style={{ width: 38, height: 38 }} resizeMode="contain" /><Text style={{ color: colors.text, fontSize: 23, fontWeight: '700' }}>SenfOnline</Text></View>
        {children}<Label muted>{t.stage}</Label>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
export function errorMessage(e: unknown, t: ReturnType<typeof useUI>['t']) {
  const status = e instanceof NativeAuthError ? e.status : 503;
  return status === 429 ? t.rate : status === 409 ? t.conflict : status >= 500 ? t.unavailable : status === 401 || status === 403 ? t.denied : t.invalid;
}
