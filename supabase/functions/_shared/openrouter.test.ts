import { callOpenRouter } from './openrouter.ts';

type FetchFn = NonNullable<Parameters<typeof callOpenRouter>[1]['fetchFn']>;

const reply = (content: unknown, init: { ok?: boolean; status?: number } = {}) =>
  ({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => ({ choices: [{ message: { content } }] }),
  }) as Response;

describe('callOpenRouter', () => {
  it('posts the request with the key and returns the JSON the model wrote', async () => {
    const fetchFn = jest.fn(async () => reply('{"found":true}')) as jest.Mock & FetchFn;
    const answer = await callOpenRouter(
      { model: 'm' },
      { apiKey: 'secret', timeoutMs: 1000, fetchFn },
    );

    expect(answer).toEqual({ found: true });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer secret');
    expect(JSON.parse(init.body)).toEqual({ model: 'm' });
  });

  it('throws when OpenRouter answers with an error status', async () => {
    const fetchFn = jest.fn(async () => reply('', { ok: false, status: 402 })) as jest.Mock & FetchFn;
    await expect(
      callOpenRouter({}, { apiKey: 'k', timeoutMs: 1000, fetchFn }),
    ).rejects.toThrow('OpenRouter responded 402');
  });

  it('gives null when the model wrote nothing, so the caller rejects it as malformed', async () => {
    const fetchFn = jest.fn(async () => reply(undefined)) as jest.Mock & FetchFn;
    await expect(callOpenRouter({}, { apiKey: 'k', timeoutMs: 1000, fetchFn })).resolves.toBeNull();
  });
});
