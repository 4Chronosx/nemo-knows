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
export async function callOpenRouter(
  requestBody: unknown,
  { apiKey, timeoutMs, fetchFn = fetch }: OpenRouterOptions,
): Promise<unknown> {
  const response = await fetchFn('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'X-Title': 'Nemo-Knows',
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`OpenRouter responded ${response.status}`);
  const completion = await response.json();
  return JSON.parse(completion.choices?.[0]?.message?.content ?? 'null');
}
