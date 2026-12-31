import { View, TextInput, type TextInputProps } from 'react-native';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
import { Label } from './Label';
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { colors, rtl } = usePreferences();
  return <View style={{ gap: 6 }}><Label>{label}</Label><TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.secondaryText} style={{ color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, minHeight: props.multiline ? 108 : 48, textAlignVertical: props.multiline ? 'top' : 'center', fontSize: 16, textAlign: rtl && props.keyboardType !== 'email-address' && !props.secureTextEntry ? 'right' : 'left' }} /></View>;
}
