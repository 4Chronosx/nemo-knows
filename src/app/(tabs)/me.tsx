import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Banner, Card, ChipButton, PrimaryButton } from '@/components/ui';
import { cleanGuardKeys, guardKey, REEF_BAN_BASICS, toggleGuardKey } from '@/domain/guard';
import { INGREDIENTS } from '@/domain/ingredients-db';
import {
  confirmReport,
  newReport,
  parseReportPrefill,
  type Report,
  validateReport,
} from '@/domain/report';
import { loadGuardKeys, saveGuardKeys } from '@/services/guard-store';
import { listReports, saveReport } from '@/services/report-store';
import { colors } from '@/theme/colors';

const PREVIEW_LENGTH = 90;

/** A fresh id for a report, so saving it again replaces and never duplicates. */
const newReportId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const preview = (text: string) =>
  text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}…` : text;

export default function MeScreen() {
  const router = useRouter();
  // "Report them" on a result opens this tab with the product and unknown names. `n` changes with
  // each request, so asking again still refills the form, even though this tab stays mounted.
  const params = useLocalSearchParams<{ product?: string; unknown?: string; n?: string }>();
  const prefill = parseReportPrefill(params);
  const requestId = params.n;

  const scroll = useRef<{ scrollTo: (options: { y: number; animated?: boolean }) => void }>(null);
  const formTop = useRef(0);

  const [guard, setGuard] = useState<string[]>([]);
  const [guardSaved, setGuardSaved] = useState(true);
  const [reports, setReports] = useState<Report[]>([]);
  const [reportsAvailable, setReportsAvailable] = useState(true);

  const [productName, setProductName] = useState(prefill.productName);
  const [ingredients, setIngredients] = useState(prefill.ingredients);
  const [message, setMessage] = useState<{ kind: 'error' | 'thanks'; text: string } | null>(null);
  const [seenRequest, setSeenRequest] = useState(requestId);

  if (requestId !== seenRequest) {
    setSeenRequest(requestId);
    setProductName(prefill.productName);
    setIngredients(prefill.ingredients);
    setMessage(null);
  }

  useEffect(() => {
    if (requestId) scroll.current?.scrollTo({ y: formTop.current, animated: true });
  }, [requestId]);

  // Tabs stay mounted, so reload each time this one comes into view.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadGuardKeys().then((outcome) => {
        if (!active) return;
        setGuardSaved(outcome.status === 'ok');
        if (outcome.status === 'ok') setGuard(outcome.keys);
      });
      void listReports().then((outcome) => {
        if (!active) return;
        setReportsAvailable(outcome.status === 'ok');
        if (outcome.status === 'ok') setReports(outcome.reports);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const changeGuard = (keys: readonly string[]) => {
    const next = cleanGuardKeys(keys);
    setGuard(next);
    void saveGuardKeys(next).then(setGuardSaved);
  };

  const send = () => {
    const check = validateReport(productName, ingredients);
    if (!check.ok) {
      setMessage({ kind: 'error', text: check.message });
      return;
    }
    const report = newReport(newReportId(), check.productName, check.ingredients);
    setReports((current) => [report, ...current]);
    void saveReport(report).then((saved) => setReportsAvailable(saved));
    setProductName('');
    setIngredients('');
    setMessage({ kind: 'thanks', text: 'Thanks, pal! Your report is waiting for review.' });
  };

  const confirm = (report: Report) => {
    const next = confirmReport(report);
    if (next === report) return;
    setReports((current) => current.map((item) => (item.id === report.id ? next : item)));
    void saveReport(next).then((saved) => setReportsAvailable(saved));
  };

  // A new scan like any other: it goes through the result screen.
  const scanIt = (report: Report) =>
    router.push({
      pathname: '/result',
      params: { text: report.ingredients, name: report.productName },
    });

  return (
    <View style={s.screen}>
      <Banner />
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={(node) => {
            scroll.current = node;
          }}
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled">
          <Card>
            <Text accessibilityRole="header" style={s.title}>
              My guard list
            </Text>
            <Text style={s.sub}>
              Pick ingredients Nemo should keep away from his home. You’ll get an intruder alert on
              a result if a product contains one. It won’t change the score.
            </Text>
            <View style={s.chips}>
              <ChipButton label="Reef-ban basics" onPress={() => changeGuard(REEF_BAN_BASICS)} />
              <ChipButton label="Clear all" onPress={() => changeGuard([])} />
            </View>
            <View style={s.chips}>
              {INGREDIENTS.map((ingredient) => {
                const key = guardKey(ingredient);
                return (
                  <ChipButton
                    key={ingredient.id}
                    label={ingredient.name}
                    selected={guard.includes(key)}
                    onPress={() => changeGuard(toggleGuardKey(guard, key))}
                  />
                );
              })}
            </View>
            {!guardSaved && (
              <Text style={s.problem} accessibilityLiveRegion="polite">
                I can’t save your guard list on this phone right now.
              </Text>
            )}
          </Card>

          <View onLayout={(event) => (formTop.current = event.nativeEvent.layout.y)}>
            <Card>
              <Text accessibilityRole="header" style={s.title}>
                Report a product
              </Text>
              <Text style={s.sub}>
                Is a product or ingredient missing? Tell the community. Reports are reviewed before
                they join the database.
              </Text>
              <TextInput
                style={s.input}
                value={productName}
                onChangeText={(value) => {
                  setProductName(value);
                  if (message?.kind === 'error') setMessage(null);
                }}
                placeholder="Product name"
                placeholderTextColor={colors.mute}
                accessibilityLabel="Product name"
              />
              <TextInput
                style={[s.input, s.multiline]}
                value={ingredients}
                onChangeText={(value) => {
                  setIngredients(value);
                  if (message?.kind === 'error') setMessage(null);
                }}
                multiline
                textAlignVertical="top"
                placeholder="Ingredient list, separated by commas"
                placeholderTextColor={colors.mute}
                accessibilityLabel="Ingredient list"
              />
              <View accessibilityLiveRegion="polite">
                {message && (
                  <Text style={message.kind === 'error' ? s.problem : s.thanks}>{message.text}</Text>
                )}
              </View>
              <PrimaryButton label="Send report" onPress={send} />
            </Card>
          </View>

          <Card>
            <Text accessibilityRole="header" style={s.title}>
              Community reports
            </Text>
            {!reportsAvailable && (
              <Text style={s.problem} accessibilityLiveRegion="polite">
                I can’t save reports on this phone right now.
              </Text>
            )}
            {reports.length === 0 ? (
              <Text style={s.sub}>No reports yet. Be the first!</Text>
            ) : (
              reports.map((report) => (
                <View key={report.id} style={s.report}>
                  <Text style={s.reportName}>{report.productName}</Text>
                  <View style={s.meta}>
                    <View style={s.pending}>
                      <Text style={s.pendingText}>Pending review</Text>
                    </View>
                    <Text style={s.votes}>{report.votes} confirmed</Text>
                  </View>
                  <Text style={s.detail}>{preview(report.ingredients)}</Text>
                  <View style={s.chips}>
                    <ChipButton
                      label={report.confirmed ? 'Confirmed' : 'Confirm'}
                      disabled={report.confirmed}
                      onPress={() => confirm(report)}
                    />
                    <ChipButton label="Scan it" onPress={() => scanIt(report)} />
                  </View>
                </View>
              ))
            )}
            <Text style={s.note}>Prototype: reports are stored on this device only.</Text>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  sub: { color: colors.mute, fontSize: 14, lineHeight: 20, marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 16,
    padding: 12,
    minHeight: 48,
    color: colors.ink,
    fontSize: 16,
    marginBottom: 10,
  },
  multiline: { minHeight: 100 },
  problem: { color: colors.concern.high.fg, fontSize: 14, fontWeight: '700', marginBottom: 10 },
  thanks: { color: colors.concern.low.fg, fontSize: 14, fontWeight: '700', marginBottom: 10 },
  report: { borderTopColor: colors.line, borderTopWidth: 1, paddingVertical: 12 },
  reportName: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginVertical: 6 },
  pending: {
    backgroundColor: colors.concern.moderate.bg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  pendingText: { color: colors.concern.moderate.fg, fontSize: 12, fontWeight: '800' },
  votes: { color: colors.mute, fontSize: 13, fontWeight: '700' },
  detail: { color: colors.mute, fontSize: 14, lineHeight: 20, marginBottom: 8 },
  note: { color: colors.mute, fontSize: 12, lineHeight: 17, marginTop: 8 },
});
