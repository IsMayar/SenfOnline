import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Label } from '@/components/ui/Label';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
export function Screen({ children }: { children: ReactNode }) {
  const { colors, rtl, t } = usePreferences();
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 18, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}><Image source={require('../../../assets/brand/symbol.png')} style={{ width: 38, height: 38 }} resizeMode="contain" /><Text style={{ color: colors.text, fontSize: 23, fontWeight: '700' }}>SenfOnline</Text></View>
        {children}<Label muted>{t.stage}</Label>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
