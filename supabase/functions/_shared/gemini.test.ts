import { callGemini, GEMINI_ENDPOINT } from './gemini.ts';

type FetchFn = NonNullable<Parameters<typeof callGemini>[1]['fetchFn']>;

const reply = (content: unknown, init: { ok?: boolean; status?: number } = {}) =>
  ({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => ({ choices: [{ message: { content } }] }),
  }) as Response;

describe('callGemini', () => {
  it('posts the request to Gemini with the key and returns the JSON the model wrote', async () => {
    const fetchFn = jest.fn(async () => reply('{"found":true}')) as jest.Mock & FetchFn;
    const answer = await callGemini({ model: 'm' }, { apiKey: 'secret', timeoutMs: 1000, fetchFn });

    expect(answer).toEqual({ found: true });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(GEMINI_ENDPOINT);
    expect(url).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\//);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer secret');
    expect(JSON.parse(init.body)).toEqual({ model: 'm' });
  });

  it('names Gemini in the error when it answers with an error status', async () => {
    const fetchFn = jest.fn(async () => reply('', { ok: false, status: 429 })) as jest.Mock & FetchFn;
    await expect(callGemini({}, { apiKey: 'k', timeoutMs: 1000, fetchFn })).rejects.toThrow(
      'Gemini responded 429',
    );
  });

  it('gives null when the model wrote nothing, so the caller can treat it as no answer', async () => {
    const fetchFn = jest.fn(async () => reply(undefined)) as jest.Mock & FetchFn;
    await expect(callGemini({}, { apiKey: 'k', timeoutMs: 1000, fetchFn })).resolves.toBeNull();
  });

  it('throws when the model wrote something that is not JSON', async () => {
    const fetchFn = jest.fn(async () => reply('Sure! Here you go')) as jest.Mock & FetchFn;
    await expect(callGemini({}, { apiKey: 'k', timeoutMs: 1000, fetchFn })).rejects.toThrow();
  });
});
