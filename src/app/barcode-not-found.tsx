import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, ChipButton, Hero, PrimaryButton } from '@/components/ui';
import { colors } from '@/theme/colors';

/** Shown when a scanned barcode isn't in Open Beauty Facts, or has no ingredient list there. */
export default function BarcodeNotFoundScreen() {
  const router = useRouter();
  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood="worried">I couldn’t find that product. It may not be in the database yet.</Hero>
        <Card>
          <Text style={s.title}>No worries, you can still check it</Text>
          <Text style={s.sub}>Read me the ingredient list from the back of the label instead.</Text>
          {/* Label photo reading arrives with the OCR slice; keep the spot so the flow is already shaped. */}
          <ChipButton label="Photo of ingredients (coming soon)" onPress={() => {}} disabled />
          <View style={s.gap} />
          {/* replace, so going back from the paste screen returns to the camera, not to this screen. */}
          <PrimaryButton label="Type or paste ingredients" onPress={() => router.replace('/paste')} />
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
  gap: { height: 12 },
});
