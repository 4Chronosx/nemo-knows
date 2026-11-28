import {
  cacheId,
  clamp,
  type IngredientRow,
  MAX_NAME,
  MAX_NOTE,
  MAX_PURPOSE,
  SEA_GROUP_IDS,
} from './estimate.ts';
import type { FactSheet } from './facts.ts';
import { describeFunctions } from './functions.ts';

export type GroundedResult = { ok: true; row: IngredientRow } | { ok: false; reason: 'invalid' };

/**
 * Builds the row to cache for an ingredient rated by rules. Only the note and the
 * sea-life groups come from the model, and its answer is untrusted: it is checked, text
 * is length-limited, and everything else (concern, kind, purpose, sources, origin, id)
 * is set here from the rating and the facts, never taken from the model, so a rules
 * rating can't be changed by the explanation that goes with it.
 */
export function toRulesRow(input: {
  key: string;
  name: string;
  facts: FactSheet;
  rating: { concern: IngredientRow['concern']; reason: string };
  answer: unknown;
}): GroundedResult {
  const { key, name, facts, rating, answer } = input;
  if (typeof answer !== 'object' || answer === null || Array.isArray(answer)) {
    return { ok: false, reason: 'invalid' };
  }
  const reply = answer as Record<string, unknown>;

  const note = clamp(reply.note, MAX_NOTE);
  const claimedGroups: unknown = reply.sea_groups;
  const id = cacheId('rules', key);
  // A rules rating has to say where it came from, so facts with no source can't make one.
  if (!note || !id || !Array.isArray(claimedGroups) || facts.sources.length === 0) {
    return { ok: false, reason: 'invalid' };
  }

  const { kind, purpose } = describeFunctions(facts.cosmeticFunctions);

  return {
    ok: true,
    row: {
      id,
      name: clamp(name, MAX_NAME) || key,
      lookup_key: key,
      aliases: [key],
      excludes: [],
      kind,
      purpose: clamp(purpose, MAX_PURPOSE),
      concern: rating.concern,
      sea_groups: SEA_GROUP_IDS.filter((group) => claimedGroups.includes(group)),
      note,
      sources: [...facts.sources],
      rating_origin: 'rules',
    },
  };
}
