import { clamp, KINDS, oneOf } from './estimate.ts';
import { MAX_LABEL_TEXT } from './label-prompt.ts';

/** Everything the cleanup needs from the outside world, so the flow can be tested without it. */
export interface CleanLabelDeps {
  /** Spends one unit of this caller's quota. False when they're over the limit. */
  consumeQuota(): Promise<boolean>;
  /** The model's raw (untrusted) answer for the scanned text. */
  askModel(text: string): Promise<unknown>;
}

export interface CleanLabelResponse {
  status: number;
  body: { found: true; text: string } | { found: false } | { error: string };
}

export const MAX_INGREDIENTS = 80;
export const MAX_INGREDIENT_NAME = 80;

const fail = (status: number, error: string): CleanLabelResponse => ({
  status,
  body: { error },
});

/** True when every "(" has a matching ")" after it. */
function balanced(text: string): boolean {
  let depth = 0;
  for (const char of text) {
    if (char === '(') depth++;
    else if (char === ')' && --depth < 0) return false;
  }
  return depth === 0;
}

/**
 * Makes one name safe to put in a comma-separated list the app's parser reads: no commas,
 * semicolons, colons or line breaks (they split the list or fake a section header such as
 * "Active ingredients:"), and no unbalanced parenthesis (the parser would let it swallow the
 * names after it).
 */
function cleanName(raw: unknown): string {
  let name = clamp(raw, 1000).replace(/[,;:\r\n•·]+/g, ' ');
  if (!balanced(name)) name = name.replace(/[()]/g, ' ');
  return clamp(name.replace(/\s+/g, ' '), MAX_INGREDIENT_NAME);
}

export type LabelTextResult =
  | { ok: true; text: string }
  | { ok: false; reason: 'not_found' | 'invalid' };

/**
 * Checks the model's answer and turns it into the text the app already reads:
 * "Active ingredients: …" and "Inactive ingredients: …" lines. The model's output is
 * untrusted: names are cleaned and length-limited, kinds must be known, and the number
 * of ingredients is capped.
 */
export function toLabelText(raw: unknown): LabelTextResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'invalid' };
  }
  const { found, ingredients } = raw as { found?: unknown; ingredients?: unknown };
  if (typeof found !== 'boolean' || !Array.isArray(ingredients)) {
    return { ok: false, reason: 'invalid' };
  }
  if (!found) return { ok: false, reason: 'not_found' };

  const groups: Record<(typeof KINDS)[number], string[]> = { active: [], inactive: [] };
  let count = 0;
  for (const entry of ingredients) {
    if (count >= MAX_INGREDIENTS) break;
    if (typeof entry !== 'object' || entry === null) continue;
    const kind = oneOf(KINDS, (entry as { kind?: unknown }).kind);
    const name = cleanName((entry as { name?: unknown }).name);
    if (!kind || !name) continue;
    groups[kind].push(name);
    count++;
  }

  const lines: string[] = [];
  if (groups.active.length) lines.push(`Active ingredients: ${groups.active.join(', ')}`);
  if (groups.inactive.length) lines.push(`Inactive ingredients: ${groups.inactive.join(', ')}`);
  return lines.length ? { ok: true, text: lines.join('\n') } : { ok: false, reason: 'not_found' };
}

/**
 * Cleans text the phone read from a label photo. Only text arrives here; the photo never
 * leaves the phone. Nothing is cached: unlike an ingredient rating, a scan is not reusable.
 */
export async function handleCleanLabel(
  input: unknown,
  deps: CleanLabelDeps,
): Promise<CleanLabelResponse> {
  const rawText = (input as { text?: unknown } | null | undefined)?.text;
  if (typeof rawText !== 'string') return fail(400, 'invalid_text');
  const text = rawText.trim().slice(0, MAX_LABEL_TEXT);
  if (!text) return fail(400, 'invalid_text');

  let allowed: boolean;
  try {
    allowed = await deps.consumeQuota();
  } catch {
    return fail(500, 'clean_failed');
  }
  if (!allowed) return fail(429, 'rate_limited');

  let answer: unknown;
  try {
    answer = await deps.askModel(text);
  } catch {
    return fail(502, 'clean_failed');
  }

  const result = toLabelText(answer);
  if (result.ok) return { status: 200, body: { found: true, text: result.text } };
  return result.reason === 'not_found'
    ? { status: 200, body: { found: false } }
    : fail(502, 'clean_failed');
}
