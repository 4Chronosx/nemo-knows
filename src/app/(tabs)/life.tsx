import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui';
import { galleryEntries } from '@/domain/sea-life-gallery';
import { colors } from '@/theme/colors';

const ENTRIES = galleryEntries();

export default function SeaLifeScreen() {
  const router = useRouter();

  return (
    <View style={s.screen}>
      <Banner />
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.intro}>Meet the sea life your products can affect. Tap one to learn more.</Text>
        {ENTRIES.map(({ id, emoji, name, threats }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${threats.length} ${threats.length === 1 ? 'ingredient' : 'ingredients'} can threaten them`}
            accessibilityHint="Opens details"
            onPress={() => router.push({ pathname: '/sea-life/[id]', params: { id } })}
            style={({ pressed }) => [s.row, pressed && s.pressed]}>
            <Text style={s.emoji} importantForAccessibility="no" accessibilityElementsHidden>
              {emoji}
            </Text>
            <View style={s.rowText}>
              <Text style={s.title}>{name}</Text>
              <Text style={s.count}>
                {threats.length} {threats.length === 1 ? 'ingredient' : 'ingredients'} can threaten them
              </Text>
            </View>
            <Text style={s.chevron}>›</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  intro: { color: colors.mute, fontSize: 15, lineHeight: 21, marginBottom: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    padding: 12,
    marginBottom: 10,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 22,
  },
  pressed: { opacity: 0.8 },
  emoji: { fontSize: 32, width: 44, textAlign: 'center' },
  rowText: { flex: 1 },
  title: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  count: { color: colors.mute, fontSize: 13, marginTop: 2 },
  chevron: { color: colors.mute, fontSize: 28, lineHeight: 30 },
});
