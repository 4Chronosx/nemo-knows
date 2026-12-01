import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, ConcernPill, Hero, PrimaryButton } from '@/components/ui';
import { galleryEntry, isGalleryId } from '@/domain/sea-life-gallery';
import { colors } from '@/theme/colors';

/** One sea-life group from the gallery: what it is, a fun fact, and the ingredients that can threaten it. */
export default function SeaLifeDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  if (!isGalleryId(id)) {
    return (
      <ScrollView contentContainerStyle={s.content}>
        <Stack.Screen options={{ title: 'Sea life' }} />
        <Hero mood="worried">I couldn’t find that sea creature.</Hero>
        <PrimaryButton label="Back to sea life" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  const { emoji, name, description, funFact, threats } = galleryEntry(id);

  return (
    <ScrollView contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: name }} />
      <Card>
        <Text style={s.emoji} importantForAccessibility="no" accessibilityElementsHidden>
          {emoji}
        </Text>
        <Text accessibilityRole="header" style={s.title}>
          {name}
        </Text>
        <Text style={s.body}>{description}</Text>
        <View style={s.fact}>
          <Text style={s.body}>
            <Text style={s.bold}>Fun fact: </Text>
            {funFact}
          </Text>
        </View>
      </Card>
      <Card>
        <Text accessibilityRole="header" style={s.heading}>
          Ingredients that can threaten them
        </Text>
        {threats.length === 0 && <Text style={s.note}>None in our database yet.</Text>}
        {threats.map((ingredient) => (
          <View key={ingredient.id} style={s.ingredient}>
            <Text style={s.ingredientName}>{ingredient.name}</Text>
            <View style={s.meta}>
              <ConcernPill concern={ingredient.concern} />
              {ingredient.estimated && (
                <View style={s.tag}>
                  <Text style={s.tagText}>LIMITED DATA</Text>
                </View>
              )}
            </View>
            <Text style={s.note}>{ingredient.note}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  emoji: { fontSize: 48, marginBottom: 4 },
  title: { color: colors.ink, fontSize: 22, fontWeight: '800' },
  body: { color: colors.ink, fontSize: 15, lineHeight: 22, marginTop: 8 },
  bold: { fontWeight: '800' },
  fact: {
    backgroundColor: colors.soft,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 16,
    padding: 12,
    marginTop: 14,
  },
  heading: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  ingredient: { borderTopColor: colors.line, borderTopWidth: 1, paddingVertical: 12, marginTop: 8 },
  ingredientName: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginVertical: 6 },
  tag: { borderColor: colors.line, borderWidth: 2, borderRadius: 999, paddingHorizontal: 8 },
  tagText: { color: colors.mute, fontSize: 11, fontWeight: '700' },
  note: { color: colors.mute, fontSize: 14, lineHeight: 20 },
});
