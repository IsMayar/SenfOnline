import { Stack } from 'expo-router';
import { PreferencesProvider } from '@/features/preferences/providers/PreferencesProvider';
export default function Layout() {
  return <PreferencesProvider><Stack screenOptions={{ headerShown: false }} /></PreferencesProvider>;
}
