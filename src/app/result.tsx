import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { type PendingItem, ResultView } from '@/components/ResultView';
import { analyzeLabel } from '@/domain/analyze';
import { lookupKey } from '@/domain/lookup-key';
import { useRecordScan } from '@/hooks/useRecordScan';
import { useResolvedIngredients } from '@/hooks/useResolvedIngredients';
import { saveScan } from '@/services/history-store';
import { createScan } from '@/services/scan-record';

/** A fresh id for this visit to the screen, so saving it again replaces and never duplicates. */
const newScanId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export default function ResultScreen() {
  const { text, name, source } = useLocalSearchParams<{
    text?: string;
    name?: string;
    /** 'barcode' when the name and ingredients came from Open Beauty Facts. */
    source?: string;
  }>();
  const [scanId] = useState(newScanId);
  const [scannedAt] = useState(() => new Date().toISOString());
  // What the phone already knows: shown immediately, no network involved.
  const local = useMemo(() => analyzeLabel(text ?? '', name), [text, name]);
  // Unknown names are looked up in the background and re-scored as each one lands.
  const { resolved, statuses } = useResolvedIngredients(local.unknown);
  const analysis = useMemo(() => analyzeLabel(text ?? '', name, resolved), [text, name, resolved]);

  const pending = useMemo(() => {
    const byKey = new Map<string, PendingItem>();
    for (const unknownName of local.unknown) {
      const key = lookupKey(unknownName);
      if (resolved.has(key) || byKey.has(key)) continue;
      byKey.set(key, { name: unknownName, status: statuses.get(key) ?? 'checking' });
    }
    return [...byKey.values()];
  }, [local.unknown, resolved, statuses]);
  const checking = pending.some((item) => item.status === 'checking');

  // The scan is saved once the lookups have settled, so History holds the finished result.
  // Saving can fail (see history-store); that must never get in the way of showing the result.
  const scan = useMemo(
    () => (checking ? null : createScan(analysis, { id: scanId, scannedAt, source })),
    [checking, analysis, scanId, scannedAt, source],
  );
  useEffect(() => {
    if (scan) void saveScan(scan);
  }, [scan]);
  // The same finished scan also counts toward the Home tab (once; reopened scans never get here).
  useRecordScan(scan);

  return <ResultView analysis={analysis} pending={pending} source={source} />;
}
