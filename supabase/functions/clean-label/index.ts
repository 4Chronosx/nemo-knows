// Deno runtime (Supabase Edge Function). This file only wires real services into
// the flow in ../_shared/handle-clean-label.ts, which is where the decisions are tested.
//
// Cleans text the phone read from a label photo (the photo itself never leaves the phone).
//
// Secrets (supabase secrets set), at least one of the two keys:
//   GEMINI_API_KEY       Google AI Studio key. Tried first, because its free tier costs nothing.
//   OPEN_ROUTER_API_KEY  Tried after Gemini, or on its own when there is no Gemini key.
//   CLEAN_LABEL_MODELS   Optional. Comma-separated Gemini models to try, best first.
// Provided by Supabase:  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from 'jsr:@supabase/supabase-js@2';

import { askFirstAvailable, buildCleanLabelAttempts } from '../_shared/clean-label-chain.ts';
import { handleCleanLabel } from '../_shared/handle-clean-label.ts';

/**
 * A scan spends one unit of the same per-install and app-wide quota as an ingredient lookup
 * (the consume_lookup counter), so the limits below match lookup-ingredient.
 */
const USER_HOURLY_LIMIT = 30;
const GLOBAL_DAILY_LIMIT = 2000;
// Per model. Several models may be tried one after another, so each gets a shorter wait.
const MODEL_TIMEOUT_MS = 20_000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // The service-role client never leaves this function; it is how we read and write the tables.
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  const { data } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = data.user;
  if (!user) return json({ error: 'unauthorized' }, 401);

  const attempts = buildCleanLabelAttempts(
    {
      geminiKey: Deno.env.get('GEMINI_API_KEY'),
      openRouterKey: Deno.env.get('OPEN_ROUTER_API_KEY'),
      geminiModels: Deno.env.get('CLEAN_LABEL_MODELS'),
    },
    { timeoutMs: MODEL_TIMEOUT_MS },
  );
  if (attempts.length === 0) return json({ error: 'clean_failed' }, 500);

  const body = await req.json().catch(() => undefined);

  const result = await handleCleanLabel(body, {
    async consumeQuota() {
      const { data, error } = await admin.rpc('consume_lookup', {
        p_user: user.id,
        p_user_limit: USER_HOURLY_LIMIT,
        p_global_limit: GLOBAL_DAILY_LIMIT,
      });
      if (error) throw error;
      return data === true;
    },

    // A model that fails is skipped for the next one. The reason is logged, because the app
    // only ever sees "clean_failed" and an unpaid balance looked just like a broken camera.
    askModel: (text) =>
      askFirstAvailable(attempts, text, (label, error) =>
        console.warn(`clean-label: ${label} failed: ${error instanceof Error ? error.message : String(error)}`),
      ),
  });
  return json(result.body, result.status);
});
