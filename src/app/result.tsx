import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, Disclaimer, Hero, IngredientRow, PrimaryButton, ScoreRing } from '@/components/ui';
import { analyzeLabel } from '@/domain/analyze';
import type { Tier } from '@/domain/types';
import { colors } from '@/theme/colors';

const SAY: Record<Tier, string> = {
  good: 'Fin-tastic! This one looks gentle on the reef.',
  worried: 'Hmm… a few of these ingredients make me nervous.',
  upset: 'Oh no! The corals and fish won’t like this one.',
};

export default function ResultScreen() {
  const router = useRouter();
  const { text, name } = useLocalSearchParams<{ text?: string; name?: string }>();
  const analysis = useMemo(() => analyzeLabel(text ?? '', name), [text, name]);

  if (analysis.isEmpty) {
    return (
      <View style={s.screen}>
        <ScrollView contentContainerStyle={s.content}>
          <Hero mood="worried">I couldn’t find any ingredients to look at.</Hero>
          <PrimaryButton label="Back to ingredients" onPress={() => router.back()} />
        </ScrollView>
      </View>
    );
  }

  const { counts, tier, rated, unknown } = analysis;
  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood={tier ?? 'worried'}>
          {tier ? SAY[tier] : 'I don’t know these ingredients yet, so I can’t give a score.'}
        </Hero>

        <Card>
          <View style={s.scoreRow}>
            <ScoreRing score={analysis.score} tier={tier} />
            <View style={s.scoreText}>
              <Text style={s.product}>{analysis.productName ?? 'Your product'}</Text>
              <Text style={s.verdict}>{analysis.verdict}</Text>
              {tier && (
                <Text style={s.counts}>
                  {counts.high} high, {counts.moderate} moderate, {counts.low} low
                </Text>
              )}
            </View>
          </View>
        </Card>

        <Card>
          <Text style={s.title}>What’s inside?</Text>
          <Text style={s.sub}>Each ingredient and what it’s for.</Text>
          {rated.map((item) => (
            <IngredientRow key={item.ingredient.id} item={item} />
          ))}
          {unknown.length > 0 && (
            <Text style={s.unknown}>Not in our database yet: {unknown.join(', ')}</Text>
          )}
        </Card>

        <Disclaimer />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  scoreText: { flex: 1 },
  product: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  verdict: { color: colors.ink, fontSize: 15, marginTop: 2 },
  counts: { color: colors.mute, fontSize: 13, marginTop: 2 },
  title: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  sub: { color: colors.mute, fontSize: 14, marginBottom: 8 },
  unknown: { color: colors.mute, fontSize: 13, marginTop: 12 },
});
