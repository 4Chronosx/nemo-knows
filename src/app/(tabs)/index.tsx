import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Banner, Card, Hero, PrimaryButton } from '@/components/ui';
import { colors } from '@/theme/colors';

export default function ScanScreen() {
  const router = useRouter();
  return (
    <View style={s.screen}>
      <Banner />
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood="good">Hi! Show me a label and I’ll tell you what’s heading down the drain.</Hero>
        <Card>
          <Text style={s.title}>Check a product</Text>
          <Text style={s.sub}>
            Sunscreen, shampoo, body wash, lotion, and anything else that rinses into drains.
          </Text>
          <PrimaryButton label="Type or paste ingredients" onPress={() => router.push('/paste')} />
          <Text style={s.soon}>Camera and barcode scanning are coming soon.</Text>
        </Card>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  sub: { color: colors.mute, fontSize: 14, lineHeight: 20, marginBottom: 14 },
  soon: { color: colors.mute, fontSize: 13, marginTop: 12, textAlign: 'center' },
});
