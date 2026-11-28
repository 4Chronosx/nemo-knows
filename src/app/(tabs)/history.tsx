import { ScrollView, StyleSheet, View } from 'react-native';

import { Banner, Hero } from '@/components/ui';
import { colors } from '@/theme/colors';

export default function HistoryScreen() {
  return (
    <View style={s.screen}>
      <Banner />
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood="good">No scans yet. Once you check a product, it will show up here.</Hero>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
});
