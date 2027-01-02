import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';

export function NativeAuthLayout({ title, onBack, logo, children }: { title: string; onBack: () => void; logo?: boolean; children: ReactNode }) {
  const { colors, dark, rtl, t } = usePreferences();
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', height: 56, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t.back} onPress={onBack} hitSlop={10} style={{ width: 26, height: 44, justifyContent: 'center', alignItems: 'flex-start' }}>
        <View style={{ width: 11, height: 11, borderColor: colors.text, borderBottomWidth: 2, borderLeftWidth: 2, transform: [{ rotate: rtl ? '225deg' : '45deg' }] }} />
      </Pressable>
      <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 20, fontWeight: '600', flex: 1, textAlign: rtl ? 'right' : 'left' }}>{title}</Text>
    </View>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        {logo && <Image accessibilityLabel="SenfOnline" source={dark ? require('../../../../assets/brand/logo-dark.png') : require('../../../../assets/brand/logo-light.png')} resizeMode="contain" style={{ width: 185, height: 65, alignSelf: 'center', marginTop: 4, marginBottom: 8 }} />}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function NativeAuthHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors, rtl } = usePreferences();
  return <View style={{ gap: 17, marginBottom: 18 }}>
    <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 28, lineHeight: 35, fontWeight: '700', textAlign: rtl ? 'right' : 'left' }}>{title}</Text>
    {!!subtitle && <Text style={{ color: colors.secondaryText, fontSize: 14, lineHeight: 21, textAlign: rtl ? 'right' : 'left' }}>{subtitle}</Text>}
  </View>;
}

export function NativeAuthField({ label, secret, ...props }: TextInputProps & { label: string; secret?: boolean }) {
  const { colors, rtl, t } = usePreferences();
  const [shown, setShown] = useState(false);
  return <View style={{ gap: 7 }}>
    <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600', textAlign: rtl ? 'right' : 'left' }}>{label}</Text>
    <View style={{ minHeight: 47, flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', borderColor: colors.border, borderWidth: 1, borderRadius: 10, backgroundColor: colors.surface }}>
      <TextInput {...props} accessibilityLabel={label} secureTextEntry={!!secret && !shown} placeholderTextColor={colors.secondaryText} style={{ flex: 1, color: colors.text, minHeight: 47, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, textAlign: rtl && !secret && props.keyboardType !== 'email-address' ? 'right' : 'left' }} />
      {secret && <Pressable accessibilityRole="button" accessibilityLabel={shown ? t.hide : t.show} onPress={() => setShown(value => !value)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 }}><Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600' }}>{shown ? t.hide : t.show}</Text></Pressable>}
    </View>
  </View>;
}

export function NativeAuthButton({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  const { colors, dark } = usePreferences();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={{ minHeight: 49, borderRadius: 14, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', padding: 12, opacity: disabled ? 0.55 : 1 }}>
    <Text style={{ fontSize: 15, fontWeight: '700', color: dark ? '#082C2C' : '#FFFFFF', textAlign: 'center' }}>{title}</Text>
  </Pressable>;
}

export function NativeAuthLink({ title, onPress, disabled, end = false }: { title: string; onPress: () => void; disabled?: boolean; end?: boolean }) {
  const { colors, rtl } = usePreferences();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', alignItems: end ? rtl ? 'flex-start' : 'flex-end' : 'center', opacity: disabled ? 0.5 : 1 }}>
    <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600', textAlign: end ? rtl ? 'left' : 'right' : 'center' }}>{title}</Text>
  </Pressable>;
}
