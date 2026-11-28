import { useEffect, useState } from 'react';

import type { Ingredient } from '@/domain/types';
import { lookupIngredient } from '@/services/ingredient-service';
import { resolveUnknowns, type SettledOutcome } from '@/services/resolve-unknowns';

export type UnresolvedStatus = Exclude<SettledOutcome['status'], 'resolved'>;

interface Results {
  resolved: ReadonlyMap<string, Ingredient>;
  statuses: ReadonlyMap<string, UnresolvedStatus>;
}

/** Results are kept with the names they belong to, so a new list starts clean. */
interface Tagged extends Results {
  source: readonly string[];
}

// One shared instance, so "nothing yet" keeps the same identity between renders.
const NOTHING: Results = { resolved: new Map(), statuses: new Map() };

/**
 * Looks up the names the on-device database doesn't know and returns what has
 * come back so far, keyed by lookupKey(name). Names with no entry in either map
 * are still being checked. Pass a referentially stable array (e.g. from useMemo).
 */
export function useResolvedIngredients(unknownNames: readonly string[]): Results {
  const [state, setState] = useState<Tagged>({ source: unknownNames, ...NOTHING });

  useEffect(() => {
    const controller = new AbortController();

    void resolveUnknowns(
      unknownNames,
      lookupIngredient,
      (key, outcome) => {
        setState((previous) => {
          const base = previous.source === unknownNames ? previous : { source: unknownNames, ...NOTHING };
          if (outcome.status === 'resolved') {
            return { ...base, resolved: new Map(base.resolved).set(key, outcome.ingredient) };
          }
          return { ...base, statuses: new Map(base.statuses).set(key, outcome.status) };
        });
      },
      { signal: controller.signal },
    );

    return () => controller.abort();
  }, [unknownNames]);

  return state.source === unknownNames ? state : NOTHING;
}
