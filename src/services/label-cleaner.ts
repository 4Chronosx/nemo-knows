import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

/** What cleaning a scanned label came back with. */
export type CleanOutcome =
  /** `text` is "Active ingredients: …" and "Inactive ingredients: …" lines, ready for the result screen. */
  | { status: 'cleaned'; text: string }
  /** The text had no ingredient list in it. */
  | { status: 'no_ingredients' }
  | { status: 'offline' }
  | { status: 'rate_limited' }
  | { status: 'failed' };

export interface CleanDeps {
  /** Gives this install its anonymous identity if it has none yet. */
  ensureSession(): Promise<'ok' | 'offline' | 'failed'>;
  /** Calls the clean-label function with the scanned text and returns what came back. */
  invoke(text: string): Promise<{ data: unknown; error: unknown }>;
}

/** The backend reads no more than this, so nothing past it is worth sending. */
export const MAX_SCAN_TEXT = 4000;

/**
 * Sends the text read from a label photo to the backend to be cleaned up. Only text goes:
 * the photo never leaves the phone. Every failure is an outcome, never a throw, so the
 * screen can always offer the paste screen as the next step.
 */
export async function cleanLabelText(rawText: string, deps: CleanDeps): Promise<CleanOutcome> {
  const text = rawText.trim().slice(0, MAX_SCAN_TEXT);
  if (!text) return { status: 'no_ingredients' };

  const session = await deps.ensureSession();
  if (session !== 'ok') return { status: session };

  let result: { data: unknown; error: unknown };
  try {
    result = await deps.invoke(text);
  } catch {
    return { status: 'failed' };
  }

  const { data, error } = result;
  if (error) {
    if (error instanceof FunctionsFetchError) return { status: 'offline' };
    if (error instanceof FunctionsHttpError && error.context?.status === 429) {
      return { status: 'rate_limited' };
    }
    return { status: 'failed' };
  }

  if (typeof data !== 'object' || data === null) return { status: 'failed' };
  const { found, text: cleaned } = data as { found?: unknown; text?: unknown };
  if (found === false) return { status: 'no_ingredients' };
  if (found === true && typeof cleaned === 'string' && cleaned.trim()) {
    return { status: 'cleaned', text: cleaned };
  }
  return { status: 'failed' };
}
