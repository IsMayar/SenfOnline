import { useRouter } from 'expo-router';
import { Button, Label } from '@/components/ui';
import { Screen } from '@/components/layout/Screen';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
export default function HomeScreen() {
  const router = useRouter();
  const { t } = usePreferences();
  return <Screen>
    <Label heading>{t.classroom} {t.anywhere}</Label>
    <Label muted>{t.tagline}</Label>
    <Button title={t.account} onPress={() => router.push('/account')} />
    <PreferencesControls />
  </Screen>;
}
