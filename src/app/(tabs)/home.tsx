import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Anemone } from '@/components/Anemone';
import { Banner, Card, Hero } from '@/components/ui';
import { type HealthState, homeHealth } from '@/domain/home-health';
import {
  CAUSES,
  type CauseId,
  causeOf,
  filledSlots,
  type Progress,
  SCANS_PER_ACTION,
} from '@/domain/progress';
import { formatScanDate } from '@/domain/scan-date';
import { loadProgress, saveCause } from '@/services/progress-store';
import { colors } from '@/theme/colors';

/** How many impact-log entries the screen lists. The record keeps a few more. */
const LOG_SHOWN = 6;

const NO_SCANS = 'Scan a product and Nemo will show how your home is doing.';

const HEALTH_LINE: Record<HealthState, string> = {
  healthy: 'Nemo’s anemone is glowing!',
  worried: 'Nemo is a little worried about his home.',
  bleaching: 'The anemone is bleaching. Safer picks help it recover.',
};

// The meter takes the same colours as the score ring in each tier.
const METER_COLOR: Record<HealthState, string> = {
  healthy: colors.concern.low.fg,
  worried: colors.concern.moderate.fg,
  bleaching: colors.concern.high.fg,
};

type State =
  | { status: 'loading' }
  | { status: 'ok'; progress: Progress; now: Date }
  | { status: 'unavailable' };

export default function HomeScreen() {
  const [state, setState] = useState<State>({ status: 'loading' });

  // Tabs stay mounted, so reload each time this one comes into view to pick up new scans.
  // The old content stays on screen while it reloads, so nothing flickers.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadProgress().then((outcome) => {
        if (active) setState(outcome.status === 'ok' ? { ...outcome, now: new Date() } : outcome);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const chooseCause = (cause: CauseId) => {
    // Show the choice straight away, then keep what was actually saved.
    setState((current) =>
      current.status === 'ok' ? { ...current, progress: { ...current.progress, cause } } : current,
    );
    void saveCause(cause).then((outcome) => {
      if (outcome.status === 'ok') setState({ ...outcome, now: new Date() });
    });
  };

  return (
    <View style={s.screen}>
      <Banner />
      <ScrollView contentContainerStyle={s.content}>
        {state.status === 'unavailable' && (
          <Hero mood="worried">I can’t open your progress on this phone right now.</Hero>
        )}
        {state.status === 'ok' && (
          <>
            <HomeScene progress={state.progress} />
            <TrackerCard progress={state.progress} now={state.now} />
            <CauseCard cause={state.progress.cause} onChoose={chooseCause} />
            <ImpactLogCard progress={state.progress} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function HomeScene({ progress }: { progress: Progress }) {
  const health = homeHealth(progress.scores);
  const known = health.state !== 'unknown';
  const percent = known ? health.percent : 0;
  return (
    <Card>
      <Anemone state={health.state} />
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Home health"
        accessibilityValue={known ? { min: 0, max: 100, now: percent } : { text: 'Not known yet' }}
        style={s.meter}>
        {health.state !== 'unknown' && (
          <View
            style={[
              s.meterFill,
              { width: `${percent}%`, backgroundColor: METER_COLOR[health.state] },
            ]}
          />
        )}
      </View>
      <Text style={s.sub}>
        {health.state === 'unknown'
          ? NO_SCANS
          : `Home health ${health.percent}%. ${HEALTH_LINE[health.state]}`}
      </Text>
    </Card>
  );
}

function TrackerCard({ progress, now }: { progress: Progress; now: Date }) {
  const filled = filledSlots(progress, now);
  return (
    <Card>
      <Text style={s.heading}>Protect the home</Text>
      <Text style={s.sub}>
        Clownfish guard their anemone, and it shelters them back. Every product you check helps you
        build a healthier home. Scan {SCANS_PER_ACTION} products in a day to earn a restoration
        action.
      </Text>
      <View
        accessible
        accessibilityLabel={`${filled} of ${SCANS_PER_ACTION} scans done in this round`}
        style={s.slots}>
        {Array.from({ length: SCANS_PER_ACTION }, (_, i) => (
          <Slot key={i} on={i < filled} />
        ))}
      </View>
      <Text style={s.sub}>
        {filled}/{SCANS_PER_ACTION} scans in this round · {progress.fundedActions}{' '}
        {progress.fundedActions === 1 ? 'action' : 'actions'} earned so far
      </Text>
    </Card>
  );
}

/** One of the 5 slots: a small coral, lit when the scan is done. */
function Slot({ on }: { on: boolean }) {
  return (
    <View style={[s.slot, on && s.slotOn]}>
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={on ? colors.orangeEdge : colors.line} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 20v-9M12 15l-5-5V6M12 13l4-4V5M5 20h14" />
      </Svg>
    </View>
  );
}

function CauseCard({ cause, onChoose }: { cause: CauseId; onChoose: (cause: CauseId) => void }) {
  return (
    <Card>
      <Text style={s.heading}>Choose your cause</Text>
      <Text style={s.sub}>Where should your next action go?</Text>
      <View accessibilityRole="radiogroup" style={s.causes}>
        {CAUSES.map((item) => {
          const selected = item.id === cause;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${item.name}. ${SCANS_PER_ACTION} scans equal: ${item.outcome}.`}
              onPress={() => onChoose(item.id)}
              style={({ pressed }) => [s.cause, selected && s.causeOn, pressed && s.pressed]}>
              <View style={[s.radio, selected && s.radioOn]}>
                {selected && <View style={s.radioDot} />}
              </View>
              <View style={s.causeText}>
                <Text style={s.causeName}>{item.name}</Text>
                <Text style={s.causeSub}>
                  {SCANS_PER_ACTION} scans = {item.outcome.toLowerCase()}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function ImpactLogCard({ progress }: { progress: Progress }) {
  return (
    <Card>
      <Text style={s.heading}>Impact log</Text>
      {progress.log.length === 0 ? (
        <Text style={s.sub}>
          Nothing yet. Your first {SCANS_PER_ACTION} scans in a day will start the log.
        </Text>
      ) : (
        progress.log.slice(0, LOG_SHOWN).map((entry) => (
          <View key={entry.at} style={s.logRow}>
            <Text style={s.logLabel}>{entry.label}</Text>
            <Text style={s.logSub}>
              {causeOf(entry.cause).name} · {formatScanDate(entry.at)}
            </Text>
          </View>
        ))
      )}
      <Text style={s.note}>
        Prototype: these actions are simulated. Nothing is funded or verified yet.
      </Text>
    </Card>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  heading: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  sub: { color: colors.mute, fontSize: 14, lineHeight: 20, marginTop: 6 },
  note: { color: colors.mute, fontSize: 12, lineHeight: 17, marginTop: 10 },
  pressed: { opacity: 0.8 },
  meter: {
    height: 12,
    borderRadius: 6,
    marginTop: 12,
    backgroundColor: colors.soft,
    borderColor: colors.line,
    borderWidth: 1,
    overflow: 'hidden',
  },
  meterFill: { height: '100%', borderRadius: 6 },
  slots: { flexDirection: 'row', gap: 8, marginTop: 12 },
  slot: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.soft,
    borderColor: colors.line,
    borderWidth: 2,
  },
  slotOn: { backgroundColor: colors.concern.moderate.bg, borderColor: colors.orange },
  causes: { marginTop: 10, gap: 8 },
  cause: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.soft,
    borderColor: colors.line,
    borderWidth: 2,
  },
  causeOn: { borderColor: colors.sea, backgroundColor: colors.card },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderColor: colors.mute,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.sea },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.sea },
  causeText: { flex: 1 },
  causeName: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  causeSub: { color: colors.mute, fontSize: 13, marginTop: 2 },
  logRow: { borderTopColor: colors.line, borderTopWidth: 1, paddingVertical: 10 },
  logLabel: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  logSub: { color: colors.mute, fontSize: 13, marginTop: 2 },
});
