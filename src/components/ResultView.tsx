import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { featuredIngredients, filterByKind, type KindFilter } from '@/domain/featured';
import { guardMatches } from '@/domain/guard';
import { guidanceFor } from '@/domain/guidance';
import { groupImpact } from '@/domain/impact';
import { reportPrefillParams } from '@/domain/report';
import type { Analysis, SeaGroupId, Tier } from '@/domain/types';
import { useGuardKeys } from '@/hooks/useGuardKeys';
import { colors } from '@/theme/colors';

import { GUARD_SAY, GuardBanner } from './GuardAlert';
import { ImpactRow, ImpactSheet } from './Impact';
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
} from './ui';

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

/** An ingredient name the on-device database doesn't know, and how far its lookup has got. */
export interface PendingItem {
  name: string;
  status: PendingStatus;
}

/**
 * The result of a scan, as one scroll. Shown for a scan that is still being looked up and
 * for one reopened from History, so both always look the same.
 * `pending` holds the names that have no rating (yet).
 */
export function ResultView({
  analysis,
  pending,
  source,
}: {
  analysis: Analysis;
  pending: readonly PendingItem[];
  /** 'barcode' when the name and ingredients came from Open Beauty Facts. */
  source?: string | undefined;
}) {
  const router = useRouter();
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState<KindFilter>('all');
  // The group id stays after the sheet closes, so its content doesn't blank mid-slide.
  const [sheet, setSheet] = useState<{ id: SeaGroupId; open: boolean } | null>(null);

  const featured = useMemo(() => featuredIngredients(analysis.rated), [analysis.rated]);
  const tips = useMemo(() => guidanceFor(analysis.rated), [analysis.rated]);
  const listed = useMemo(() => filterByKind(analysis.rated, filter), [analysis.rated, filter]);
  // Only rated ingredients: names still being looked up never count toward a group.
  const groups = useMemo(() => groupImpact(analysis.rated), [analysis.rated]);
  // The person's guard list is an alert only: it adds a banner and tags and leaves the score alone.
  const guardKeys = useGuardKeys();
  const guarded = useMemo(
    () => guardMatches(analysis.rated, guardKeys),
    [analysis.rated, guardKeys],
  );
  const guardedIds = useMemo(() => new Set(guarded.map((item) => item.id)), [guarded]);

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
  const checking = pending.some((item) => item.status === 'checking');
  const hasRated = rated.length > 0;
  // "Nothing is of concern" is only true once every ingredient has been rated.
  const allRated = pending.length === 0;
  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood={tier ?? 'worried'}>
          {checking
            ? 'Hang on, I’m looking up a few ingredients…'
            : guarded.length > 0
              ? GUARD_SAY
              : tier
                ? SAY[tier]
                : 'I don’t know these ingredients yet, so I can’t give a score.'}
        </Hero>

        {guarded.length > 0 && <GuardBanner names={guarded.map((item) => item.name)} />}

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
              <IngredientRow
                key={item.ingredient.id}
                item={item}
                guarded={guardedIds.has(item.ingredient.id)}
              />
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
            {!checking && (
              <ChipButton
                label="Report them"
                onPress={() =>
                  router.dismissTo({
                    pathname: '/me',
                    params: reportPrefillParams(
                      analysis.productName,
                      pending.map((item) => item.name),
                    ),
                  })
                }
              />
            )}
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
                  listed.map((item) => (
                    <IngredientRow
                      key={item.ingredient.id}
                      item={item}
                      guarded={guardedIds.has(item.ingredient.id)}
                    />
                  ))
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
