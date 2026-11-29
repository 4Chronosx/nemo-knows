import {
  type CleanLabelDeps,
  handleCleanLabel,
  MAX_INGREDIENTS,
  toLabelText,
} from './handle-clean-label.ts';
import { MAX_LABEL_TEXT } from './label-prompt.ts';

const modelAnswer = {
  found: true,
  ingredients: [
    { name: 'Oxybenzone 6%', kind: 'active' },
    { name: 'Octinoxate', kind: 'active' },
    { name: 'Water', kind: 'inactive' },
    { name: 'Glycerin', kind: 'inactive' },
  ],
};

function deps(overrides: Partial<CleanLabelDeps> = {}): CleanLabelDeps & {
  consumeQuota: jest.Mock;
  askModel: jest.Mock;
} {
  return {
    consumeQuota: jest.fn(async () => true),
    askModel: jest.fn(async () => modelAnswer),
    ...overrides,
  } as CleanLabelDeps & { consumeQuota: jest.Mock; askModel: jest.Mock };
}

describe('handleCleanLabel', () => {
  it('returns the cleaned list as text in the shape the app already reads', async () => {
    const result = await handleCleanLabel({ text: '0xybenzone 6% ...' }, deps());
    expect(result).toEqual({
      status: 200,
      body: {
        found: true,
        text: 'Active ingredients: Oxybenzone 6%, Octinoxate\nInactive ingredients: Water, Glycerin',
      },
    });
  });

  it.each([undefined, null, {}, { text: 5 }, { text: '' }, { text: '   \n ' }])(
    'rejects input without usable text (%j) before spending quota or calling the model',
    async (input) => {
      const d = deps();
      const result = await handleCleanLabel(input, d);
      expect(result).toEqual({ status: 400, body: { error: 'invalid_text' } });
      expect(d.consumeQuota).not.toHaveBeenCalled();
      expect(d.askModel).not.toHaveBeenCalled();
    },
  );

  it('sends the model the trimmed text, cut to the limit', async () => {
    const d = deps();
    await handleCleanLabel({ text: `  ${'a'.repeat(MAX_LABEL_TEXT + 10)}  ` }, d);
    expect(d.askModel).toHaveBeenCalledWith('a'.repeat(MAX_LABEL_TEXT));
  });

  it('answers 429 when the install is over its limit, without calling the model', async () => {
    const d = deps({ consumeQuota: jest.fn(async () => false) });
    const result = await handleCleanLabel({ text: 'Water, Glycerin' }, d);
    expect(result).toEqual({ status: 429, body: { error: 'rate_limited' } });
    expect(d.askModel).not.toHaveBeenCalled();
  });

  it('says no list was found, with a 200, when the model finds no ingredient list', async () => {
    const d = deps({ askModel: jest.fn(async () => ({ found: false, ingredients: [] })) });
    const result = await handleCleanLabel({ text: 'Net wt 50 ml. Made in France.' }, d);
    expect(result).toEqual({ status: 200, body: { found: false } });
  });

  it('treats a claimed list with no usable ingredients as not found', async () => {
    const d = deps({
      askModel: jest.fn(async () => ({ found: true, ingredients: [{ name: ' ', kind: 'active' }] })),
    });
    const result = await handleCleanLabel({ text: 'blurry' }, d);
    expect(result).toEqual({ status: 200, body: { found: false } });
  });

  it('fails with 502 when the model answer is not in the expected shape', async () => {
    for (const bad of [null, 'text', [], {}, { found: 'yes', ingredients: [] }, { found: true }]) {
      const d = deps({ askModel: jest.fn(async () => bad) });
      const result = await handleCleanLabel({ text: 'Water' }, d);
      expect(result).toEqual({ status: 502, body: { error: 'clean_failed' } });
    }
  });

  it('fails with 502 when the model call throws', async () => {
    const d = deps({
      askModel: jest.fn(async () => {
        throw new Error('timeout');
      }),
    });
    const result = await handleCleanLabel({ text: 'Water' }, d);
    expect(result).toEqual({ status: 502, body: { error: 'clean_failed' } });
  });

  it('fails with 500 when the quota check throws, without calling the model', async () => {
    const d = deps({
      consumeQuota: jest.fn(async () => {
        throw new Error('db down');
      }),
    });
    const result = await handleCleanLabel({ text: 'Water' }, d);
    expect(result).toEqual({ status: 500, body: { error: 'clean_failed' } });
    expect(d.askModel).not.toHaveBeenCalled();
  });
});

describe('toLabelText', () => {
  it('writes active and inactive sections, keeping label order within each', () => {
    const result = toLabelText({
      found: true,
      ingredients: [
        { name: 'Water', kind: 'inactive' },
        { name: 'Zinc Oxide', kind: 'active' },
        { name: 'Glycerin', kind: 'inactive' },
      ],
    });
    expect(result).toEqual({
      ok: true,
      text: 'Active ingredients: Zinc Oxide\nInactive ingredients: Water, Glycerin',
    });
  });

  it('leaves out a section that has nothing in it', () => {
    expect(
      toLabelText({ found: true, ingredients: [{ name: 'Water', kind: 'inactive' }] }),
    ).toEqual({ ok: true, text: 'Inactive ingredients: Water' });
  });

  it('cleans each name so it cannot break the list apart or fake a section header', () => {
    const result = toLabelText({
      found: true,
      ingredients: [
        { name: 'Sodium Laureth Sulfate, SLES', kind: 'inactive' },
        { name: 'Active ingredients: Fake', kind: 'inactive' },
        { name: 'Line one\nline two; three', kind: 'inactive' },
      ],
    });
    expect(result).toEqual({
      ok: true,
      text: 'Inactive ingredients: Sodium Laureth Sulfate SLES, Active ingredients Fake, Line one line two three',
    });
  });

  it('keeps balanced parentheses but strips unbalanced ones, which would swallow the names after them', () => {
    const result = toLabelText({
      found: true,
      ingredients: [
        { name: 'Aqua (Water)', kind: 'inactive' },
        { name: 'Tocopherol (Vitamin E', kind: 'inactive' },
        { name: 'Glycerin', kind: 'inactive' },
      ],
    });
    expect(result).toEqual({
      ok: true,
      text: 'Inactive ingredients: Aqua (Water), Tocopherol Vitamin E, Glycerin',
    });
  });

  it('drops blank names, unknown kinds and non-object entries', () => {
    const result = toLabelText({
      found: true,
      ingredients: [
        { name: '  ', kind: 'active' },
        { name: 'Mystery', kind: 'maybe' },
        'Water',
        null,
        { name: 'Glycerin', kind: 'inactive' },
      ],
    });
    expect(result).toEqual({ ok: true, text: 'Inactive ingredients: Glycerin' });
  });

  it('limits each name and the number of ingredients', () => {
    const many = Array.from({ length: MAX_INGREDIENTS + 20 }, (_, i) => ({
      name: `Ingredient${i}`,
      kind: 'inactive',
    }));
    const full = toLabelText({ found: true, ingredients: many });
    expect(full.ok && full.text.split(', ').length).toBe(MAX_INGREDIENTS);

    const long = toLabelText({
      found: true,
      ingredients: [{ name: 'x'.repeat(500), kind: 'inactive' }],
    });
    expect(long).toEqual({ ok: true, text: `Inactive ingredients: ${'x'.repeat(80)}` });
  });

  it('says not found when no list is claimed or nothing usable is left', () => {
    const notFound = { ok: false, reason: 'not_found' };
    expect(toLabelText({ found: false, ingredients: [] })).toEqual(notFound);
    expect(toLabelText({ found: true, ingredients: [] })).toEqual(notFound);
    expect(
      toLabelText({ found: true, ingredients: [{ name: ' ', kind: 'active' }] }),
    ).toEqual(notFound);
  });

  it('says invalid when the answer is not in the expected shape', () => {
    const invalid = { ok: false, reason: 'invalid' };
    for (const bad of [null, 'nope', [], {}, { found: 'yes', ingredients: [] }, { found: true }]) {
      expect(toLabelText(bad)).toEqual(invalid);
    }
  });
});
