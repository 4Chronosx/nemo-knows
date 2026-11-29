import { type CleanOutcome, cleanLabelText } from './label-cleaner';
import { ensureSession } from './session';
import { getSupabase } from './supabase';

/** Asks the backend to find and clean the ingredient list in text read from a label photo. */
export async function cleanLabel(text: string): Promise<CleanOutcome> {
  let supabase: ReturnType<typeof getSupabase>;
  try {
    supabase = getSupabase();
  } catch {
    // Missing .env: nothing can be cleaned, but the paste screen still works.
    return { status: 'failed' };
  }

  return cleanLabelText(text, {
    ensureSession: () => ensureSession(supabase),
    invoke: (body) => supabase.functions.invoke('clean-label', { body: { text: body } }),
  });
}
