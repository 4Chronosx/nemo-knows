import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Banner, Hero, ScoreRing } from '@/components/ui';
import { formatScanDate } from '@/domain/scan-date';
import { listScans } from '@/services/history-store';
import { type ScanSummary, scanTitle } from '@/services/scan-record';
import { colors } from '@/theme/colors';

type State =
  | { status: 'loading' }
  | { status: 'ok'; scans: ScanSummary[] }
  | { status: 'unavailable' };

export default function HistoryScreen() {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: 'loading' });

  // Tabs stay mounted, so reload each time this one comes into view to pick up new scans.
  // The old list stays on screen while it reloads, so nothing flickers.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void listScans().then((outcome) => {
        if (active) setState(outcome);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <View style={s.screen}>
      <Banner />
      <ScrollView contentContainerStyle={s.content}>
        {state.status === 'unavailable' && (
          <Hero mood="worried">I can’t open your history on this phone right now.</Hero>
        )}
        {state.status === 'ok' && state.scans.length === 0 && (
          <Hero mood="good">No scans yet. Once you check a product, it will show up here.</Hero>
        )}
        {state.status === 'ok' &&
          state.scans.map((scan) => {
            const title = scanTitle(scan);
            const date = formatScanDate(scan.scannedAt);
            return (
              <Pressable
                key={scan.id}
                accessibilityRole="button"
                accessibilityLabel={`${title}, score ${scan.score} out of 100, ${date}`}
                onPress={() => router.push({ pathname: '/saved/[id]', params: { id: scan.id } })}
                style={({ pressed }) => [s.row, pressed && s.pressed]}>
                <ScoreRing score={scan.score} tier={scan.tier} size={52} />
                <View style={s.rowText}>
                  <Text style={s.title} numberOfLines={2}>
                    {title}
                  </Text>
                  <Text style={s.date}>{date}</Text>
                </View>
                <Text style={s.chevron}>›</Text>
              </Pressable>
            );
          })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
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
  rowText: { flex: 1 },
  title: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  date: { color: colors.mute, fontSize: 13, marginTop: 2 },
  chevron: { color: colors.mute, fontSize: 28, lineHeight: 30 },
});
