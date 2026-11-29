import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, ChipButton, Hero, PrimaryButton } from '@/components/ui';
import { colors } from '@/theme/colors';

/** Shown when a scanned barcode isn't in Open Beauty Facts, or has no ingredient list there. */
export default function BarcodeNotFoundScreen() {
  const router = useRouter();
  // Back to the Scan tab in the mode asked for. `n` makes each request new, even for the same mode,
  // so a second "not found" still switches the mode. Dismissing (not pushing) means going back from
  // there returns to the camera, not to this screen.
  const tryInstead = (mode: 'photo' | 'type') =>
    router.dismissTo({ pathname: '/', params: { mode, n: String(Date.now()) } });
  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood="worried">I couldn’t find that product. It may not be in the database yet.</Hero>
        <Card>
          <Text style={s.title}>No worries, you can still check it</Text>
          <Text style={s.sub}>Read me the ingredient list from the back of the label instead.</Text>
          <PrimaryButton label="Photo of ingredients" onPress={() => tryInstead('photo')} />
          <View style={s.gap} />
          <ChipButton label="Type the ingredients" onPress={() => tryInstead('type')} />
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
