import { callChatCompletions } from './chat-completions.ts';

export interface OpenRouterOptions {
  apiKey: string;
  timeoutMs: number;
  /** Stands in for `fetch` in tests. */
  fetchFn?: typeof fetch;
}

/**
 * Sends a chat-completions request body to OpenRouter and returns the model's JSON answer.
 * The answer is still untrusted: callers validate it before using any of it.
 * Throws when the request fails, times out or comes back with an error status.
 */
export function callOpenRouter(
  requestBody: unknown,
  { apiKey, timeoutMs, fetchFn }: OpenRouterOptions,
): Promise<unknown> {
  return callChatCompletions('https://openrouter.ai/api/v1/chat/completions', requestBody, {
    provider: 'OpenRouter',
    apiKey,
    timeoutMs,
    headers: { 'X-Title': 'Nemo-Knows' },
    ...(fetchFn && { fetchFn }),
  });
}
