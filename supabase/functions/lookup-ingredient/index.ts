// Deno runtime (Supabase Edge Function). This file only wires real services into
// the flow in ../_shared/handle-lookup.ts, which is where the decisions are tested.
//
// Secrets (supabase secrets set):  OPEN_ROUTER_API_KEY
// Provided by Supabase:            SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from 'jsr:@supabase/supabase-js@2';

import type { IngredientRow } from '../_shared/estimate.ts';
import { handleLookup, type LookupDeps } from '../_shared/handle-lookup.ts';
import { buildRequest } from '../_shared/prompt.ts';

/** LLM lookups one install may spend per hour, and the whole app per day. */
const USER_HOURLY_LIMIT = 30;
const GLOBAL_DAILY_LIMIT = 2000;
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

  const apiKey = Deno.env.get('OPEN_ROUTER_API_KEY');
  if (!apiKey) return json({ error: 'lookup_failed' }, 500);

  const body = await req.json().catch(() => undefined);

  const deps: LookupDeps = {
    async findCached(key) {
      const { data, error } = await admin.rpc('find_ingredient', { p_key: key });
      if (error) throw error;
      return (data?.[0] as IngredientRow | undefined) ?? null;
    },

    async consumeQuota() {
      const { data, error } = await admin.rpc('consume_lookup', {
        p_user: user.id,
        p_user_limit: USER_HOURLY_LIMIT,
        p_global_limit: GLOBAL_DAILY_LIMIT,
      });
      if (error) throw error;
      return data === true;
    },

    async askModel(name) {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'X-Title': 'Nemo-Knows',
        },
        body: JSON.stringify(buildRequest(name)),
        signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`OpenRouter responded ${response.status}`);
      const completion = await response.json();
      return JSON.parse(completion.choices?.[0]?.message?.content ?? 'null');
    },

    async save(row) {
      // If another request cached this name first, keep theirs and return it.
      const { error } = await admin
        .from('ingredients')
        .upsert(row, { onConflict: 'lookup_key', ignoreDuplicates: true });
      if (error) throw error;
      const { data, error: readError } = await admin
        .from('ingredients')
        .select('*')
        .eq('lookup_key', row.lookup_key)
        .single();
      if (readError) throw readError;
      return data as IngredientRow;
    },
  };

  const result = await handleLookup(body, deps);
  return json(result.body, result.status);
});
