import { FunctionsFetchError, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';

import { parseIngredient } from './parse-ingredient';
import type { LookupFn } from './resolve-unknowns';
import { ensureSession } from './session';
import { getSupabase } from './supabase';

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
