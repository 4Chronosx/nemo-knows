import { useEffect, useRef } from 'react';

import { recordFinishedScan } from '@/services/progress-store';
import type { SavedScan } from '@/services/scan-record';

/**
 * Counts a finished, brand-new scan toward the Home tab's progress, once. Pass null while the
 * scan isn't finished. It belongs on the result screen only: a scan reopened from History is
 * not new and must not use it. A failure to save is ignored, like saving to History.
 */
export function useRecordScan(scan: SavedScan | null): void {
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (!scan || recorded.current === scan.id) return;
    recorded.current = scan.id;
    void recordFinishedScan(scan.score);
  }, [scan]);
}
