import {
  askFirstAvailable,
  buildCleanLabelAttempts,
  DEFAULT_GEMINI_MODELS,
  type ModelAttempt,
  parseModelList,
} from './clean-label-chain.ts';
import { MODEL } from './prompt.ts';

const ANSWER = { found: true, ingredients: [{ name: 'Water', kind: 'inactive' }] };

/** A fetch that answers every request the way the providers do, and records what was sent. */
function fakeFetch(content: unknown = JSON.stringify(ANSWER)) {
  return jest.fn(
    async () =>
      ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) }) as Response,
  );
}

const sent = (fetchFn: jest.Mock, index = 0) => {
  const [url, init] = fetchFn.mock.calls[index] as unknown as [string, any];
  return { url, auth: init.headers.Authorization as string, body: JSON.parse(init.body) };
};

describe('parseModelList', () => {
  it('splits on commas and trims', () => {
    expect(parseModelList(' a, b ,c ', ['x'])).toEqual(['a', 'b', 'c']);
  });

  it.each([['nothing', undefined], ['null', null], ['an empty string', ''], ['only blanks', ' , ,, ']])(
    'gives the fallback for %s',
    (_label, value) => {
      expect(parseModelList(value, ['x', 'y'])).toEqual(['x', 'y']);
    },
  );

  it('hands back a copy, so changing it cannot change the defaults', () => {
    const list = parseModelList(undefined, DEFAULT_GEMINI_MODELS);
    list.push('oops');
    expect(DEFAULT_GEMINI_MODELS).not.toContain('oops');
  });
});

describe('buildCleanLabelAttempts', () => {
  it('has nothing to try when no key is set, or the keys are blank', () => {
    expect(buildCleanLabelAttempts({}, { timeoutMs: 1 })).toEqual([]);
    expect(buildCleanLabelAttempts({ geminiKey: '  ', openRouterKey: '' }, { timeoutMs: 1 })).toEqual([]);
  });

  describe('with a Gemini key', () => {
    it('tries each default Gemini model, in order', () => {
      const attempts = buildCleanLabelAttempts({ geminiKey: 'g' }, { timeoutMs: 1 });
      expect(attempts.map((a) => a.label)).toEqual(DEFAULT_GEMINI_MODELS.map((m) => `gemini:${m}`));
    });

    it('uses the models in CLEAN_LABEL_MODELS instead when it is set', () => {
      const attempts = buildCleanLabelAttempts(
        { geminiKey: 'g', geminiModels: 'one, two' },
        { timeoutMs: 1 },
      );
      expect(attempts.map((a) => a.label)).toEqual(['gemini:one', 'gemini:two']);
    });

    it('asks Gemini with its own key, the chosen model, and the strict clean-label request', async () => {
      const fetchFn = fakeFetch();
      const [first] = buildCleanLabelAttempts({ geminiKey: 'g-key' }, { timeoutMs: 1000, fetchFn });

      const answer = await first.ask('Ingredients: Water');

      expect(answer).toEqual(ANSWER);
      const { url, auth, body } = sent(fetchFn);
      expect(url).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\//);
      expect(auth).toBe('Bearer g-key');
      expect(body.model).toBe(DEFAULT_GEMINI_MODELS[0]);
      expect(body.response_format).toMatchObject({ type: 'json_schema', json_schema: { strict: true } });
      expect(JSON.stringify(body.messages)).toContain('Ingredients: Water');
    });
  });

  describe('with an OpenRouter key', () => {
    it('tries OpenRouter with its own key and the OpenRouter model', async () => {
      const fetchFn = fakeFetch();
      const attempts = buildCleanLabelAttempts({ openRouterKey: 'or-key' }, { timeoutMs: 1000, fetchFn });
      expect(attempts.map((a) => a.label)).toEqual([`openrouter:${MODEL}`]);

      await attempts[0].ask('Water');

      const { url, auth, body } = sent(fetchFn);
      expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
      expect(auth).toBe('Bearer or-key');
      expect(body.model).toBe(MODEL);
    });
  });

  it('puts Gemini first and OpenRouter last when both keys are set', () => {
    const labels = buildCleanLabelAttempts(
      { geminiKey: 'g', openRouterKey: 'o' },
      { timeoutMs: 1 },
    ).map((a) => a.label);
    expect(labels[0]).toMatch(/^gemini:/);
    expect(labels[labels.length - 1]).toMatch(/^openrouter:/);
    expect(labels).toHaveLength(DEFAULT_GEMINI_MODELS.length + 1);
  });
});

describe('askFirstAvailable', () => {
  const works = (label: string, answer: unknown = ANSWER): ModelAttempt & { ask: jest.Mock } => ({
    label,
    ask: jest.fn(async () => answer),
  });
  const breaks = (label: string, message = 'boom'): ModelAttempt & { ask: jest.Mock } => ({
    label,
    ask: jest.fn(async () => {
      throw new Error(message);
    }),
  });

  it('returns the first answer and does not bother the others', async () => {
    const [a, b] = [works('a'), works('b')];
    await expect(askFirstAvailable([a, b], 'text')).resolves.toEqual(ANSWER);
    expect(a.ask).toHaveBeenCalledWith('text');
    expect(b.ask).not.toHaveBeenCalled();
  });

  it('moves on to the next model when one fails, and says which one failed', async () => {
    const onFailure = jest.fn();
    const answer = await askFirstAvailable([breaks('a', 'Gemini responded 503'), works('b')], 't', onFailure);
    expect(answer).toEqual(ANSWER);
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenCalledWith('a', expect.objectContaining({ message: 'Gemini responded 503' }));
  });

  it('treats a model that wrote nothing as a failure and moves on', async () => {
    const onFailure = jest.fn();
    const answer = await askFirstAvailable([works('a', null), works('b')], 't', onFailure);
    expect(answer).toEqual(ANSWER);
    expect(onFailure).toHaveBeenCalledWith('a', expect.objectContaining({ message: expect.stringContaining('no answer') }));
  });

  it('throws the last error when every model fails', async () => {
    await expect(askFirstAvailable([breaks('a', 'first'), breaks('b', 'last')], 't')).rejects.toThrow('last');
  });

  it('throws when there is no model to ask', async () => {
    await expect(askFirstAvailable([], 't')).rejects.toThrow(/no model/i);
  });

  it('does not call onFailure when the first model answers', async () => {
    const onFailure = jest.fn();
    await askFirstAvailable([works('a')], 't', onFailure);
    expect(onFailure).not.toHaveBeenCalled();
  });
});
