import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

export type SessionState = 'ok' | 'offline' | 'failed';

let signingIn: Promise<SessionState> | null = null;

/**
 * Gives this install an anonymous identity the first time it's needed. Shared
 * between concurrent calls, so a scan with several unknown names signs in once.
 */
export function ensureSession(supabase: SupabaseClient): Promise<SessionState> {
  signingIn ??= (async (): Promise<SessionState> => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return 'ok';
    const { error } = await supabase.auth.signInAnonymously();
    if (!error) return 'ok';
    return isAuthRetryableFetchError(error) ? 'offline' : 'failed';
  })().finally(() => {
    // Shared only while in flight: after a success getSession() answers instantly,
    // and after a failure the next call should try again.
    signingIn = null;
  });
  return signingIn;
}
