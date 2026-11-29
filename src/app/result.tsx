import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ImpactRow, ImpactSheet } from '@/components/Impact';
import {
  Attribution,
  Card,
  ChipButton,
  Disclaimer,
  ExpanderButton,
  Hero,
  IngredientRow,
  PendingRow,
  type PendingStatus,
  PrimaryButton,
  ScoreRing,
  TipRow,
} from '@/components/ui';
import { analyzeLabel } from '@/domain/analyze';
import { featuredIngredients, filterByKind, type KindFilter } from '@/domain/featured';
import { guidanceFor } from '@/domain/guidance';
import { groupImpact } from '@/domain/impact';
import { lookupKey } from '@/domain/lookup-key';
import type { SeaGroupId, Tier } from '@/domain/types';
import { useResolvedIngredients } from '@/hooks/useResolvedIngredients';
import { colors } from '@/theme/colors';

/** What the mascot says. The mascot's mood follows the same tier. */
const SAY: Record<Tier, string> = {
  good: 'Fin-tastic! This one looks gentle on the reef.',
  worried: 'Hmm… a few of these ingredients make me nervous.',
  upset: 'Oh no! The corals and fish won’t like this one.',
};

const FILTERS: { value: KindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

const EMPTY_FILTER: Record<KindFilter, string> = {
  all: 'No ingredients to show.',
  active: 'This label has no active ingredients that I know.',
  inactive: 'This label has no inactive ingredients that I know.',
};

export default function ResultScreen() {
  const router = useRouter();
  const { text, name, source } = useLocalSearchParams<{
    text?: string;
    name?: string;
    /** 'barcode' when the name and ingredients came from Open Beauty Facts. */
    source?: string;
  }>();
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState<KindFilter>('all');
  // The group id stays after the sheet closes, so its content doesn't blank mid-slide.
  const [sheet, setSheet] = useState<{ id: SeaGroupId; open: boolean } | null>(null);
  // What the phone already knows: shown immediately, no network involved.
  const local = useMemo(() => analyzeLabel(text ?? '', name), [text, name]);
  // Unknown names are looked up in the background and re-scored as each one lands.
  const { resolved, statuses } = useResolvedIngredients(local.unknown);
  const analysis = useMemo(() => analyzeLabel(text ?? '', name, resolved), [text, name, resolved]);

  const pending = useMemo(() => {
    const byKey = new Map<string, { name: string; status: PendingStatus }>();
    for (const unknownName of local.unknown) {
      const key = lookupKey(unknownName);
      if (resolved.has(key) || byKey.has(key)) continue;
      byKey.set(key, { name: unknownName, status: statuses.get(key) ?? 'checking' });
    }
    return [...byKey.values()];
  }, [local.unknown, resolved, statuses]);
  const checking = pending.some((item) => item.status === 'checking');

  const featured = useMemo(() => featuredIngredients(analysis.rated), [analysis.rated]);
  const tips = useMemo(() => guidanceFor(analysis.rated), [analysis.rated]);
  const listed = useMemo(() => filterByKind(analysis.rated, filter), [analysis.rated, filter]);
  // Only rated ingredients: names still being looked up never count toward a group.
  const groups = useMemo(() => groupImpact(analysis.rated), [analysis.rated]);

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

  const { counts, tier, rated, coverage } = analysis;
  const hasRated = rated.length > 0;
  // "Nothing is of concern" is only true once every ingredient has been rated.
  const allRated = pending.length === 0;
  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood={tier ?? 'worried'}>
          {checking
            ? 'Hang on, I’m looking up a few ingredients…'
            : tier
              ? SAY[tier]
              : 'I don’t know these ingredients yet, so I can’t give a score.'}
        </Hero>

        <Card>
          <View style={s.scoreRow}>
            <ScoreRing score={analysis.score} tier={tier} pending={checking} />
            <View style={s.scoreText}>
              <Text style={s.product}>{analysis.productName ?? 'Your product'}</Text>
              <Text style={s.verdict}>{checking ? 'Calculating…' : analysis.verdict}</Text>
              {tier && !checking && (
                <Text style={s.counts}>
                  {counts.high} high, {counts.moderate} moderate, {counts.low} low
                </Text>
              )}
              <Text style={s.counts}>
                Based on {coverage.rated} of {coverage.total} ingredients
                {coverage.estimated > 0 ? ` · ${coverage.estimated} estimated` : ''}
              </Text>
            </View>
          </View>
        </Card>

        {hasRated && (
          <Card>
            <Text style={s.title}>What to look for</Text>
            {checking ? (
              <Text style={s.sub}>I’ll have tips once I’ve checked everything.</Text>
            ) : featured.mode === 'none' && !allRated ? (
              <Text style={s.sub}>
                I couldn’t check every ingredient, so I can’t say there’s nothing to worry about.
              </Text>
            ) : (
              tips.map((tip) => <TipRow key={tip}>{tip}</TipRow>)
            )}
          </Card>
        )}

        {featured.mode !== 'none' && (
          <Card>
            <Text style={s.title}>
              {featured.mode === 'concern' ? 'Of most concern' : 'Worth a look'}
            </Text>
            <Text style={s.sub}>
              {featured.mode === 'concern'
                ? 'These matter most for sea life.'
                : 'Nothing is high concern, but these are worth knowing about.'}
            </Text>
            {featured.items.map((item) => (
              <IngredientRow key={item.ingredient.id} item={item} />
            ))}
          </Card>
        )}

        {hasRated && featured.mode === 'none' && allRated && (
          <Card>
            <Text style={s.title}>No ingredients of concern</Text>
            <Text style={s.sub}>Everything I recognised on this label looks low concern.</Text>
          </Card>
        )}

        {pending.length > 0 && (
          <Card>
            <Text style={s.title}>Not rated yet</Text>
            {pending.map((item) => (
              <PendingRow key={item.name} name={item.name} status={item.status} />
            ))}
          </Card>
        )}

        {hasRated && (
          <Card>
            <ExpanderButton
              label={showAll ? 'Hide all ingredients' : `Show all ingredients (${rated.length})`}
              expanded={showAll}
              onPress={() => setShowAll((open) => !open)}
            />
            {showAll && (
              <>
                <View style={s.filters}>
                  {FILTERS.map(({ value, label }) => (
                    <ChipButton
                      key={value}
                      label={label}
                      selected={filter === value}
                      onPress={() => setFilter(value)}
                    />
                  ))}
                </View>
                {listed.length === 0 ? (
                  <Text style={s.sub}>{EMPTY_FILTER[filter]}</Text>
                ) : (
                  listed.map((item) => <IngredientRow key={item.ingredient.id} item={item} />)
                )}
              </>
            )}
          </Card>
        )}

        {hasRated && (
          <Card>
            <Text style={s.title}>Who and what is affected</Text>
            {groups.length > 0 ? (
              <>
                <Text style={s.sub}>
                  {checking
                    ? 'Still checking some ingredients, so this may grow. Tap a group to see why.'
                    : !allRated
                      ? 'I couldn’t check every ingredient, so this may be incomplete. Tap a group to see why.'
                      : 'Tap a group to see why.'}
                </Text>
                <ImpactRow groups={groups} onSelect={(id) => setSheet({ id, open: true })} />
              </>
            ) : (
              <Text style={s.sub}>
                {checking
                  ? 'Still checking some ingredients…'
                  : !allRated
                    ? 'I couldn’t check every ingredient, so I can’t say no sea life is affected.'
                    : 'Good news! None of the ingredients I rated look linked to sea-life concerns.'}
              </Text>
            )}
          </Card>
        )}

        <Disclaimer />
        {source === 'barcode' && <Attribution />}
      </ScrollView>

      <ImpactSheet
        group={groups.find((group) => group.id === sheet?.id)}
        visible={sheet?.open ?? false}
        onClose={() => setSheet((current) => current && { ...current, open: false })}
      />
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
  filters: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginVertical: 10 },
});
