export interface ChatCompletionsOptions {
  /** Named in the error when a request fails, e.g. "OpenRouter". */
  provider: string;
  apiKey: string;
  timeoutMs: number;
  /** Extra headers, for providers that ask for them. */
  headers?: Record<string, string>;
  /** Stands in for `fetch` in tests. */
  fetchFn?: typeof fetch;
}

/**
 * Sends a chat-completions request body to any provider that speaks the OpenAI format
 * (OpenRouter and Gemini's compatible endpoint both do) and returns the JSON the model wrote.
 * The answer is still untrusted: callers validate it before using any of it.
 * Throws when the request fails, times out, comes back with an error status, or the model's
 * reply isn't JSON.
 */
export async function callChatCompletions(
  url: string,
  requestBody: unknown,
  { provider, apiKey, timeoutMs, headers, fetchFn = fetch }: ChatCompletionsOptions,
): Promise<unknown> {
  const response = await fetchFn(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`${provider} responded ${response.status}`);
  const completion = await response.json();
  return JSON.parse(completion.choices?.[0]?.message?.content ?? 'null');
}
