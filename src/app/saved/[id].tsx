import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { type PendingItem, ResultView } from '@/components/ResultView';
import { Hero, PrimaryButton } from '@/components/ui';
import { type GetOutcome, getScan } from '@/services/history-store';
import { colors } from '@/theme/colors';

/**
 * A scan reopened from History. It shows the result exactly as it was saved and starts no
 * lookups, so it opens straight away and works with no connection.
 */
export default function SavedScanScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [outcome, setOutcome] = useState<GetOutcome | null>(null);

  useEffect(() => {
    let active = true;
    void getScan(id).then((result) => {
      if (active) setOutcome(result);
    });
    return () => {
      active = false;
    };
  }, [id]);

  // Names that had no rating when the scan was saved stay unrated, with no new lookup.
  const pending = useMemo<PendingItem[]>(
    () =>
      outcome?.status === 'found'
        ? outcome.scan.analysis.unknown.map((name) => ({ name, status: 'not_found' }))
        : [],
    [outcome],
  );

  if (outcome?.status === 'found') {
    return <ResultView analysis={outcome.scan.analysis} pending={pending} source={outcome.scan.source} />;
  }

  return (
    <View style={s.screen}>
      {outcome !== null && (
        <ScrollView contentContainerStyle={s.content}>
          <Hero mood="worried">
            {outcome.status === 'missing'
              ? 'I couldn’t find that scan any more.'
              : 'I can’t open your history on this phone right now.'}
          </Hero>
          <PrimaryButton label="Back to history" onPress={() => router.back()} />
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
});
