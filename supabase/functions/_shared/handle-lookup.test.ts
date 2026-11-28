import { type IngredientRow } from './estimate.ts';
import { handleLookup, type LookupDeps } from './handle-lookup.ts';

const row = (overrides: Partial<IngredientRow> = {}): IngredientRow => ({
  id: 'niacinamide',
  name: 'Niacinamide',
  lookup_key: 'niacinamide',
  aliases: ['niacinamide'],
  excludes: [],
  kind: 'inactive',
  purpose: 'Skin-conditioning vitamin',
  concern: 'low',
  sea_groups: [],
  note: 'Not known to harm sea life.',
  sources: ['llm-estimate'],
  rating_origin: 'llm_estimate',
  ...overrides,
});

const modelAnswer = {
  is_ingredient: true,
  name: 'Niacinamide',
  kind: 'inactive',
  purpose: 'Skin-conditioning vitamin',
  concern: 'low',
  note: 'Not known to harm sea life.',
  sea_groups: [],
};

function deps(overrides: Partial<LookupDeps> = {}): LookupDeps & {
  findCached: jest.Mock;
  consumeQuota: jest.Mock;
  askModel: jest.Mock;
  save: jest.Mock;
} {
  return {
    findCached: jest.fn(async () => null),
    consumeQuota: jest.fn(async () => true),
    askModel: jest.fn(async () => modelAnswer),
    save: jest.fn(async (r: IngredientRow) => r),
    ...overrides,
  } as never;
}

describe('handleLookup', () => {
  describe('on a cache hit', () => {
    it('returns the cached rating in the shape the app uses', async () => {
      const d = deps({ findCached: jest.fn(async () => row({ sea_groups: ['coral'] })) });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result).toEqual({
        status: 200,
        body: {
          ingredient: {
            id: 'niacinamide',
            name: 'Niacinamide',
            aliases: ['niacinamide'],
            kind: 'inactive',
            purpose: 'Skin-conditioning vitamin',
            concern: 'low',
            seaGroups: ['coral'],
            note: 'Not known to harm sea life.',
            estimated: true,
          },
        },
      });
    });

    it('does not spend quota or call the model', async () => {
      const d = deps({ findCached: jest.fn(async () => row()) });
      await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.consumeQuota).not.toHaveBeenCalled();
      expect(d.askModel).not.toHaveBeenCalled();
    });

    it('looks the name up by its normalised key', async () => {
      const d = deps({ findCached: jest.fn(async () => row()) });
      await handleLookup({ name: '  NIACINAMIDE ' }, d);
      expect(d.findCached).toHaveBeenCalledWith('niacinamide');
    });

    it('does not flag a seed rating as an estimate', async () => {
      const d = deps({ findCached: jest.fn(async () => row({ rating_origin: 'seed' })) });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result.body).toHaveProperty('ingredient.estimated', false);
    });
  });

  describe('on a cache miss', () => {
    it('asks the model, caches an estimate and returns it', async () => {
      const d = deps();
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.askModel).toHaveBeenCalledWith('Niacinamide');
      expect(d.save).toHaveBeenCalledWith(
        expect.objectContaining({ lookup_key: 'niacinamide', rating_origin: 'llm_estimate' }),
      );
      expect(result.status).toBe(200);
      expect(result.body).toHaveProperty('ingredient.estimated', true);
    });

    it('returns what was stored when a concurrent request saved first', async () => {
      const winner = row({ id: 'winner', note: 'Saved by the other request.' });
      const d = deps({ save: jest.fn(async () => winner) });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result.body).toHaveProperty('ingredient.note', 'Saved by the other request.');
    });

    it('refuses with 429 and never calls the model when over quota', async () => {
      const d = deps({ consumeQuota: jest.fn(async () => false) });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result).toEqual({ status: 429, body: { error: 'rate_limited' } });
      expect(d.askModel).not.toHaveBeenCalled();
      expect(d.save).not.toHaveBeenCalled();
    });

    it('reports not-an-ingredient without caching it', async () => {
      const d = deps({ askModel: jest.fn(async () => ({ is_ingredient: false })) });
      const result = await handleLookup({ name: 'may contain traces' }, d);
      expect(result).toEqual({ status: 200, body: { ingredient: null } });
      expect(d.save).not.toHaveBeenCalled();
    });

    it('fails with 502 and caches nothing when the model throws', async () => {
      const d = deps({
        askModel: jest.fn(async () => {
          throw new Error('upstream down');
        }),
      });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result).toEqual({ status: 502, body: { error: 'lookup_failed' } });
      expect(d.save).not.toHaveBeenCalled();
    });

    it('fails with 502 and caches nothing when the model answer is unusable', async () => {
      const d = deps({ askModel: jest.fn(async () => ({ ...modelAnswer, concern: 'severe' })) });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result).toEqual({ status: 502, body: { error: 'lookup_failed' } });
      expect(d.save).not.toHaveBeenCalled();
    });

    it('fails with 502 when saving fails, rather than returning an unsaved rating', async () => {
      const d = deps({
        save: jest.fn(async () => {
          throw new Error('db down');
        }),
      });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result.status).toBe(502);
    });
  });

  it('fails with 500 when the cache itself cannot be read', async () => {
    const d = deps({
      findCached: jest.fn(async () => {
        throw new Error('db down');
      }),
    });
    expect((await handleLookup({ name: 'Niacinamide' }, d)).status).toBe(500);
    expect(d.askModel).not.toHaveBeenCalled();
  });

  it.each([
    ['no body', undefined],
    ['a body without a name', {}],
    ['a name that is not text', { name: 42 }],
    ['an empty name', { name: '   ' }],
    ['a name over 100 characters', { name: 'x'.repeat(101) }],
  ])('rejects %s with 400 before touching anything', async (_label, input) => {
    const d = deps();
    expect(await handleLookup(input, d)).toEqual({ status: 400, body: { error: 'invalid_name' } });
    expect(d.findCached).not.toHaveBeenCalled();
  });
});
