import { Stack } from 'expo-router';
import { PreferencesProvider } from '@/features/preferences/PreferencesProvider';
export default function Layout() {
  return <PreferencesProvider><Stack screenOptions={{ headerShown: false }} /></PreferencesProvider>;
}
