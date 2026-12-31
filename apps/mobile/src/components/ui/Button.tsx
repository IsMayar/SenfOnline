import { Pressable, Text } from 'react-native';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
export function Button({ title, onPress, secondary = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  const { colors, dark } = usePreferences();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ minHeight: 48, borderRadius: 12, backgroundColor: secondary ? colors.surface : colors.primary, borderWidth: 1, borderColor: secondary ? colors.border : colors.primary, justifyContent: 'center', padding: 12, opacity: disabled ? 0.5 : 1 }}>
    <Text style={{ color: secondary ? colors.primary : dark ? '#102A43' : '#FFFFFF', fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
  </Pressable>;
}
