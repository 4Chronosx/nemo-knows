import { lookupKey } from '@/domain/lookup-key';
import type { Ingredient } from '@/domain/types';

/** What one remote lookup came back with. */
export type LookupOutcome =
  | { status: 'resolved'; ingredient: Ingredient }
  /** The server decided this isn't an ingredient it can rate. */
  | { status: 'not_found' }
  | { status: 'offline' }
  | { status: 'rate_limited' }
  | { status: 'failed' };

/** An outcome the orchestrator can also produce without calling the server. */
export type SettledOutcome = LookupOutcome | { status: 'skipped' };

export type LookupFn = (name: string, signal?: AbortSignal) => Promise<LookupOutcome>;

export interface ResolveOptions {
  /** How many lookups may run at once. */
  concurrency?: number;
  /** Names beyond this are reported as skipped, to bound cost per scan. */
  maxNames?: number;
  signal?: AbortSignal;
}

export const DEFAULT_CONCURRENCY = 3;
export const DEFAULT_MAX_NAMES = 25;

/**
 * Looks up names the on-device database doesn't know, a few at a time, and
 * reports each one as soon as it settles so the screen can update in place.
 *
 * Names are de-duplicated by lookupKey, and `onOutcome` is called with that key.
 * Once the phone is offline or rate limited, the remaining names get that same
 * outcome without more calls. After `signal` aborts, nothing more is started or reported.
 */
export async function resolveUnknowns(
  names: readonly string[],
  lookup: LookupFn,
  onOutcome: (key: string, outcome: SettledOutcome) => void,
  { concurrency = DEFAULT_CONCURRENCY, maxNames = DEFAULT_MAX_NAMES, signal }: ResolveOptions = {},
): Promise<void> {
  const keys = [...new Set(names.map(lookupKey).filter(Boolean))];
  const queue = keys.slice(0, maxNames);

  const emit = (key: string, outcome: SettledOutcome) => {
    if (!signal?.aborted) onOutcome(key, outcome);
  };

  for (const key of keys.slice(maxNames)) emit(key, { status: 'skipped' });

  let next = 0;
  let halted: 'offline' | 'rate_limited' | null = null;

  async function worker() {
    while (next < queue.length && !signal?.aborted) {
      const key = queue[next++];
      if (halted) {
        emit(key, { status: halted });
        continue;
      }

      let outcome: LookupOutcome;
      try {
        outcome = await lookup(key, signal);
      } catch {
        outcome = { status: 'failed' };
      }
      if (signal?.aborted) return;

      if (outcome.status === 'offline' || outcome.status === 'rate_limited') {
        halted = outcome.status;
      }
      emit(key, outcome);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(Math.max(1, concurrency), queue.length) }, worker),
  );
}
