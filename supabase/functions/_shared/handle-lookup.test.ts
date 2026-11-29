import { type IngredientRow } from './estimate.ts';
import type { FactSheet } from './facts.ts';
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

// Facts strong enough to rate from: the median of 10 results is 0.5 mg/L, which is high.
const ratedFacts: FactSheet = {
  cosmeticFunctions: ['uv-filter'],
  aquaticToxicity: { lowestMgPerL: 0.001, medianMgPerL: 0.5, results: 10 },
  sources: ['PubChem', 'EPA ECOTOX'],
};
const noFacts = { facts: { sources: [] } as FactSheet, failedSources: [] as string[] };
const explanation = { note: 'Explained from the facts.', sea_groups: ['coral'] };

function deps(overrides: Partial<LookupDeps> = {}): LookupDeps & {
  findCached: jest.Mock;
  consumeQuota: jest.Mock;
  retrieveFacts: jest.Mock;
  explain: jest.Mock;
  askModel: jest.Mock;
  save: jest.Mock;
} {
  return {
    findCached: jest.fn(async () => null),
    consumeQuota: jest.fn(async () => true),
    // By default no public source knows the ingredient, so the labelled estimate is used.
    retrieveFacts: jest.fn(async () => noFacts),
    explain: jest.fn(async () => explanation),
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

  describe('when public data can rate the ingredient', () => {
    const withFacts = (facts: FactSheet = ratedFacts, failedSources: string[] = []) => ({
      retrieveFacts: jest.fn(async () => ({ facts, failedSources })),
    });

    it('rates by rules, has the model only explain, and caches the result as firm data', async () => {
      const d = deps(withFacts());
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.explain).toHaveBeenCalledWith('Niacinamide', ratedFacts, {
        concern: 'high',
        reason: expect.any(String),
      });
      expect(d.askModel).not.toHaveBeenCalled();
      expect(d.save).toHaveBeenCalledWith(
        expect.objectContaining({
          lookup_key: 'niacinamide',
          concern: 'high',
          rating_origin: 'rules',
          sources: ['PubChem', 'EPA ECOTOX'],
          note: 'Explained from the facts.',
        }),
      );
      expect(result.status).toBe(200);
      expect(result.body).toMatchObject({ ingredient: { concern: 'high', estimated: false } });
    });

    it('keeps the rule’s rating even when the model’s answer claims another', async () => {
      const d = deps({
        ...withFacts(),
        explain: jest.fn(async () => ({ ...explanation, concern: 'low', sources: ['x'] })),
      });
      await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.save).toHaveBeenCalledWith(
        expect.objectContaining({ concern: 'high', sources: ['PubChem', 'EPA ECOTOX'] }),
      );
    });

    it('stores the sea-life groups the data names, not the ones the model suggests', async () => {
      const d = deps({
        ...withFacts({ ...ratedFacts, seaGroups: ['coral', 'fish'] }),
        explain: jest.fn(async () => ({ ...explanation, sea_groups: ['mammal', 'people'] })),
      });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.save).toHaveBeenCalledWith(expect.objectContaining({ sea_groups: ['coral', 'fish'] }));
      expect(result.body).toMatchObject({ ingredient: { seaGroups: ['coral', 'fish'] } });
    });

    it('forces high on a regulation match even when the toxicity data says low', async () => {
      const facts: FactSheet = {
        ...ratedFacts,
        aquaticToxicity: { lowestMgPerL: 400, medianMgPerL: 500, results: 10 },
        regulations: [{ region: 'Hawaii', summary: 'Banned.' }],
        sources: ['PubChem', 'EPA ECOTOX', 'Regulation list'],
      };
      const d = deps(withFacts(facts));
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result.body).toMatchObject({ ingredient: { concern: 'high' } });
    });

    it('spends quota once and retrieves facts only after the quota check', async () => {
      const d = deps(withFacts());
      await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.consumeQuota).toHaveBeenCalledTimes(1);
      expect(d.retrieveFacts).toHaveBeenCalledWith('Niacinamide');
    });

    it('fails with 502 and caches nothing when the explanation call fails, rather than guessing', async () => {
      const d = deps({
        ...withFacts(),
        explain: jest.fn(async () => {
          throw new Error('upstream down');
        }),
      });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result).toEqual({ status: 502, body: { error: 'lookup_failed' } });
      expect(d.save).not.toHaveBeenCalled();
      expect(d.askModel).not.toHaveBeenCalled();
    });

    it('fails with 502 and caches nothing when the explanation is unusable', async () => {
      const d = deps({ ...withFacts(), explain: jest.fn(async () => ({ sea_groups: [] })) });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result).toEqual({ status: 502, body: { error: 'lookup_failed' } });
      expect(d.save).not.toHaveBeenCalled();
    });

    it('fails with 502 when saving fails, rather than returning an unsaved rating', async () => {
      const d = deps({
        ...withFacts(),
        save: jest.fn(async () => {
          throw new Error('db down');
        }),
      });
      expect((await handleLookup({ name: 'Niacinamide' }, d)).status).toBe(502);
    });

    it('returns what was stored when a concurrent request saved first', async () => {
      const winner = row({ id: 'winner', note: 'Saved by the other request.', rating_origin: 'rules' });
      const d = deps({ ...withFacts(), save: jest.fn(async () => winner) });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(result.body).toHaveProperty('ingredient.note', 'Saved by the other request.');
    });

    it('returns the rating but does not cache it when a source failed, since the facts are incomplete', async () => {
      const d = deps(withFacts(ratedFacts, ['Open Beauty Facts (CosIng)']));
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.save).not.toHaveBeenCalled();
      expect(result.status).toBe(200);
      expect(result.body).toMatchObject({ ingredient: { concern: 'high', estimated: false } });
    });
  });

  describe('when public data has nothing to rate from', () => {
    it('uses the labelled estimate and never asks for an explanation', async () => {
      const d = deps();
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.retrieveFacts).toHaveBeenCalledWith('Niacinamide');
      expect(d.explain).not.toHaveBeenCalled();
      expect(d.askModel).toHaveBeenCalledWith('Niacinamide');
      expect(d.save).toHaveBeenCalledWith(expect.objectContaining({ rating_origin: 'llm_estimate' }));
      expect(result.body).toMatchObject({ ingredient: { estimated: true } });
    });

    it('rates by rules when thin data comes with a regulation match', async () => {
      const facts: FactSheet = {
        regulations: [{ region: 'Hawaii', summary: 'Banned.' }],
        sources: ['Regulation list'],
      };
      const d = deps({ retrieveFacts: jest.fn(async () => ({ facts, failedSources: [] })) });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.askModel).not.toHaveBeenCalled();
      expect(result.body).toMatchObject({ ingredient: { concern: 'high', estimated: false } });
    });

    it('returns the estimate but does not cache it when a source failed, so an outage leaves no lasting guess', async () => {
      const d = deps({
        retrieveFacts: jest.fn(async () => ({ facts: { sources: [] }, failedSources: ['PubChem'] })),
      });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.save).not.toHaveBeenCalled();
      expect(result.status).toBe(200);
      expect(result.body).toMatchObject({ ingredient: { estimated: true } });
    });

    it('treats a retrieval that throws as every source having failed', async () => {
      const d = deps({
        retrieveFacts: jest.fn(async () => {
          throw new Error('unexpected');
        }),
      });
      const result = await handleLookup({ name: 'Niacinamide' }, d);
      expect(d.save).not.toHaveBeenCalled();
      expect(result.body).toMatchObject({ ingredient: { estimated: true } });
    });
  });

  it('does not retrieve facts on a cache hit or when over quota', async () => {
    const hit = deps({ findCached: jest.fn(async () => row()) });
    await handleLookup({ name: 'Niacinamide' }, hit);
    expect(hit.retrieveFacts).not.toHaveBeenCalled();

    const limited = deps({ consumeQuota: jest.fn(async () => false) });
    await handleLookup({ name: 'Niacinamide' }, limited);
    expect(limited.retrieveFacts).not.toHaveBeenCalled();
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
