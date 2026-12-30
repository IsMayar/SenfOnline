import { Stack } from 'expo-router';
import { Preferences } from '../src/ui';
export default function Layout() {
  return <Preferences><Stack screenOptions={{ headerShown: false }} /></Preferences>;
}
