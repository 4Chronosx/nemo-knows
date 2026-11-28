import {
  FunctionsFetchError,
  FunctionsHttpError,
  isAuthRetryableFetchError,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { parseIngredient } from './parse-ingredient';
import type { LookupFn } from './resolve-unknowns';
import { getSupabase } from './supabase';

type SessionState = 'ok' | 'offline' | 'failed';

let signingIn: Promise<SessionState> | null = null;

/**
 * Gives this install an anonymous identity the first time it's needed. Shared
 * between concurrent lookups, so a scan with several unknown names signs in once.
 */
function ensureSession(supabase: SupabaseClient): Promise<SessionState> {
  signingIn ??= (async (): Promise<SessionState> => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return 'ok';
    const { error } = await supabase.auth.signInAnonymously();
    if (!error) return 'ok';
    return isAuthRetryableFetchError(error) ? 'offline' : 'failed';
  })().finally(() => {
    // Shared only while in flight: after a success getSession() answers instantly,
    // and after a failure the next lookup should try again.
    signingIn = null;
  });
  return signingIn;
}

/** Asks the backend to rate one ingredient name the on-device database doesn't know. */
export const lookupIngredient: LookupFn = async (name) => {
  let supabase: SupabaseClient;
  try {
    supabase = getSupabase();
  } catch {
    return { status: 'failed' };
  }

  const session = await ensureSession(supabase);
  if (session !== 'ok') return { status: session };

  const { data, error } = await supabase.functions.invoke('lookup-ingredient', { body: { name } });

  if (error) {
    if (error instanceof FunctionsFetchError) return { status: 'offline' };
    if (error instanceof FunctionsHttpError && error.context.status === 429) {
      return { status: 'rate_limited' };
    }
    return { status: 'failed' };
  }

  if (data?.ingredient === null) return { status: 'not_found' };
  const ingredient = parseIngredient(data?.ingredient);
  return ingredient ? { status: 'resolved', ingredient } : { status: 'failed' };
};
