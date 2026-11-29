import type { BarcodeScanningResult } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { analyzeLabel } from '@/domain/analyze';
import { lookupProduct } from '@/services/product-lookup';

export type BarcodePhase = 'idle' | 'looking' | 'unavailable';

/**
 * Turns a scanned barcode into a result: looks the product up, then opens the result
 * screen, or the "not found" screen. Pass `onScanned` to the camera while `phase` is 'idle'.
 */
export function useBarcodeLookup() {
  const router = useRouter();
  const [phase, setPhase] = useState<BarcodePhase>('idle');
  // The camera reports the same barcode many times a second. Only the first one counts,
  // because the lookup service asks for one request per real scan.
  const locked = useRef(false);
  const lookup = useRef<AbortController | null>(null);

  /** Ready for a fresh scan, and drops any lookup that is still running. */
  const reset = useCallback(() => {
    lookup.current?.abort();
    locked.current = false;
    setPhase('idle');
  }, []);

  // Arriving at (or coming back to) the tab: ready for a fresh scan. Leaving: drop any lookup.
  useFocusEffect(
    useCallback(() => {
      reset();
      return () => lookup.current?.abort();
    }, [reset]),
  );

  const onScanned = useCallback(
    async ({ data }: BarcodeScanningResult) => {
      if (locked.current) return;
      locked.current = true;
      setPhase('looking');

      const controller = new AbortController();
      lookup.current = controller;
      const outcome = await lookupProduct(data, { signal: controller.signal });
      if (controller.signal.aborted) return;

      if (outcome.status === 'found' && !analyzeLabel(outcome.ingredients).isEmpty) {
        router.push({
          pathname: '/result',
          params: {
            text: outcome.ingredients,
            ...(outcome.name && { name: outcome.name }),
            source: 'barcode',
          },
        });
      } else if (outcome.status === 'found' || outcome.status === 'not_found') {
        router.push('/barcode-not-found');
      } else {
        setPhase('unavailable');
      }
    },
    [router],
  );

  return { phase, onScanned, reset };
}
