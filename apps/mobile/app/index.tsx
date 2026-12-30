import { useRouter } from 'expo-router';
import { Button, Label, PreferencesControls, Screen, useUI } from '../src/ui';
export default function Home() {
  const router = useRouter();
  const { t } = useUI();
  return <Screen>
    <Label heading>{t.classroom} {t.anywhere}</Label>
    <Label muted>{t.tagline}</Label>
    <Button title={t.account} onPress={() => router.push('/account')} />
    <PreferencesControls />
  </Screen>;
}
