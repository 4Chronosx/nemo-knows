import { callGemini } from './gemini.ts';
import { buildCleanLabelRequest } from './label-prompt.ts';
import { callOpenRouter } from './openrouter.ts';
import { MODEL } from './prompt.ts';

/**
 * The Gemini models to try for cleaning a label, best first. The second is a rolling alias,
 * so if the first is ever retired for new users (as the 2.5 models already were) scans keep
 * working. Override with the CLEAN_LABEL_MODELS secret (a comma-separated list) to change it
 * without a code change.
 */
export const DEFAULT_GEMINI_MODELS: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
];

/** One model that can be asked to clean a label. */
export interface ModelAttempt {
  /** For the logs, e.g. "gemini:gemini-3.5-flash-lite". */
  label: string;
  /** The model's raw (untrusted) answer. Throws when the request fails. */
  ask(text: string): Promise<unknown>;
}

export interface CleanLabelConfig {
  geminiKey?: string | null | undefined;
  openRouterKey?: string | null | undefined;
  /** Comma-separated Gemini model names, or nothing for the defaults. */
  geminiModels?: string | null | undefined;
}

/** Reads a comma-separated list, ignoring blanks. Gives the fallback when nothing is left. */
export function parseModelList(value: string | null | undefined, fallback: readonly string[]): string[] {
  const names = (value ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  return names.length > 0 ? names : [...fallback];
}

/**
 * The models to try, in order: each Gemini model (when there is a Gemini key), then
 * OpenRouter (when there is an OpenRouter key). Empty when neither key is set.
 */
export function buildCleanLabelAttempts(
  config: CleanLabelConfig,
  options: { timeoutMs: number; fetchFn?: typeof fetch },
): ModelAttempt[] {
  const { timeoutMs, fetchFn } = options;
  const transport = fetchFn ? { fetchFn } : {};
  const attempts: ModelAttempt[] = [];

  const geminiKey = config.geminiKey?.trim();
  if (geminiKey) {
    for (const model of parseModelList(config.geminiModels, DEFAULT_GEMINI_MODELS)) {
      attempts.push({
        label: `gemini:${model}`,
        ask: (text) =>
          callGemini(buildCleanLabelRequest(text, model), { apiKey: geminiKey, timeoutMs, ...transport }),
      });
    }
  }

  const openRouterKey = config.openRouterKey?.trim();
  if (openRouterKey) {
    attempts.push({
      label: `openrouter:${MODEL}`,
      ask: (text) =>
        callOpenRouter(buildCleanLabelRequest(text, MODEL), {
          apiKey: openRouterKey,
          timeoutMs,
          ...transport,
        }),
    });
  }
  return attempts;
}

/**
 * Asks each model in turn and returns the first answer. A model that fails (busy, retired,
 * out of credit, timed out, or wrote nothing usable as JSON) is skipped, so one model being
 * down doesn't stop scans. Throws the last error when every model fails, or when there are none.
 * `onFailure` is told about each skipped model, so a quiet failure still reaches the logs.
 */
export async function askFirstAvailable(
  attempts: readonly ModelAttempt[],
  text: string,
  onFailure?: (label: string, error: unknown) => void,
): Promise<unknown> {
  let lastError: unknown = new Error('no model is configured');
  for (const attempt of attempts) {
    try {
      const answer = await attempt.ask(text);
      if (answer !== null && answer !== undefined) return answer;
      lastError = new Error(`${attempt.label} wrote no answer`);
    } catch (error) {
      lastError = error;
    }
    onFailure?.(attempt.label, lastError);
  }
  throw lastError;
}
