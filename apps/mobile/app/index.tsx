import { Text, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { brand } from '@senfonline/design-tokens';
import { messages } from '@senfonline/i18n';

export default function Home() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <Text style={styles.brand}>SenfOnline</Text>
        <Text accessibilityRole="header" style={styles.title}>{messages.en.foundationTitle}</Text>
        <Text style={styles.body}>{messages.en.foundationDescription}</Text>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', backgroundColor: '#F8FAFC' },
  content: { padding: 28, gap: 14 },
  brand: { color: brand.teal, fontSize: 15, fontWeight: '600' },
  title: { color: brand.navy, fontSize: 36, fontWeight: '700' },
  body: { color: '#52677B', fontSize: 17, lineHeight: 25 },
});
