import { callChatCompletions } from './chat-completions.ts';

/** Google's OpenAI-compatible endpoint, so the same request body works as for OpenRouter. */
export const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';

export interface GeminiOptions {
  apiKey: string;
  timeoutMs: number;
  /** Stands in for `fetch` in tests. */
  fetchFn?: typeof fetch;
}

/**
 * Sends a chat-completions request body to Gemini and returns the model's JSON answer.
 * The answer is still untrusted: callers validate it before using any of it.
 * Throws when the request fails, times out or comes back with an error status.
 */
export function callGemini(
  requestBody: unknown,
  { apiKey, timeoutMs, fetchFn }: GeminiOptions,
): Promise<unknown> {
  return callChatCompletions(GEMINI_ENDPOINT, requestBody, {
    provider: 'Gemini',
    apiKey,
    timeoutMs,
    ...(fetchFn && { fetchFn }),
  });
}
