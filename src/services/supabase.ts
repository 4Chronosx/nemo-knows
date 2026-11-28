import 'expo-sqlite/localStorage/install';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | undefined;

/**
 * The shared Supabase client, created on first use. It's lazy so that a missing
 * or wrong .env only breaks lookups of unknown ingredients; the on-device
 * database still rates everything it knows.
 *
 * Both env values are public by design (they ship in the app). The OpenRouter key
 * is NOT here: it lives only as a secret on the Edge Function.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
  if (!url || !key) {
    throw new Error(
      'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_KEY. Copy .env.example to .env, fill them in, then restart Expo.',
    );
  }

  client = createClient(url, key, {
    auth: {
      // expo-sqlite's localStorage keeps the anonymous session across launches.
      storage: localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return client;
}
