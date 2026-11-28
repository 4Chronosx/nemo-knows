import { INGREDIENTS } from '../../../src/domain/ingredients-db';
import { SEA_GROUP_IDS, toEstimateRow } from './estimate.ts';

const valid = {
  is_ingredient: true,
  name: 'Hyaluronic Acid',
  kind: 'inactive',
  purpose: 'Holds water on the skin',
  concern: 'low',
  note: 'Breaks down easily and is not known to harm sea life.',
  sea_groups: [],
};

describe('toEstimateRow', () => {
  it('turns a valid model answer into a cacheable estimate row', () => {
    const result = toEstimateRow(valid, 'hyaluronic acid');
    expect(result).toEqual({
      ok: true,
      row: {
        id: expect.stringMatching(/^est-hyaluronic-acid-[a-z0-9]+$/),
        name: 'Hyaluronic Acid',
        lookup_key: 'hyaluronic acid',
        aliases: ['hyaluronic acid'],
        excludes: [],
        kind: 'inactive',
        purpose: 'Holds water on the skin',
        concern: 'low',
        sea_groups: [],
        note: 'Breaks down easily and is not known to harm sea life.',
        sources: ['llm-estimate'],
        rating_origin: 'llm_estimate',
      },
    });
  });

  it('always marks the row as an estimate, whatever the model claims', () => {
    const result = toEstimateRow(
      { ...valid, rating_origin: 'seed', sources: ['EPA'], excludes: ['water'] },
      'hyaluronic acid',
    );
    expect(result.ok && result.row).toMatchObject({
      rating_origin: 'llm_estimate',
      sources: ['llm-estimate'],
      excludes: [],
    });
  });

  it('keeps known sea-life groups once each and drops invented ones', () => {
    const result = toEstimateRow(
      { ...valid, concern: 'high', sea_groups: ['coral', 'dragons', 'coral', 'fish'] },
      'x',
    );
    expect(result.ok && result.row.sea_groups).toEqual(['coral', 'fish']);
  });

  it('trims long text rather than rejecting it', () => {
    const result = toEstimateRow(
      { ...valid, purpose: 'p'.repeat(500), note: ` ${'n'.repeat(900)} ` },
      'x',
    );
    expect(result.ok && result.row.purpose.length).toBeLessThanOrEqual(120);
    expect(result.ok && result.row.note.length).toBeLessThanOrEqual(300);
  });

  it('falls back to the requested name when the model gives no usable one', () => {
    const result = toEstimateRow({ ...valid, name: '   ' }, 'niacinamide');
    expect(result.ok && result.row.name).toBe('niacinamide');
  });

  describe('id', () => {
    const idFor = (key: string, name = 'Anything') => {
      const result = toEstimateRow({ ...valid, name }, key);
      return result.ok ? result.row.id : undefined;
    };

    it('is url-safe and built from the cache key, not the name the model chose', () => {
      expect(idFor('peg-8 / dimethicone (cosmetic grade)', 'Whatever The Model Says')).toMatch(
        /^est-peg-8-dimethicone-cosmetic-grade-[a-z0-9]+$/,
      );
    });

    it('can never equal a seed id, even when the model calls the ingredient "Water"', () => {
      const id = idFor('water', 'Water');
      expect(id).not.toBe('water');
      expect(id).toMatch(/^est-/);
      for (const seed of INGREDIENTS) expect(idFor(seed.id, seed.name)).not.toBe(seed.id);
    });

    it('is the same for the same key and different for keys that only look alike', () => {
      expect(idFor('niacinamide')).toBe(idFor('niacinamide', 'Another Name'));
      expect(idFor('a b')).not.toBe(idFor('a-b'));
    });
  });

  it('uses the requested name when the model gives one with no letters or digits', () => {
    const result = toEstimateRow({ ...valid, name: '!!!' }, 'niacinamide');
    expect(result.ok && result.row.name).toBe('niacinamide');
  });

  it('rejects a key with no letters or digits, since no id can be built from it', () => {
    expect(toEstimateRow(valid, '!!!')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('says so when the model decides the text is not a cosmetic ingredient', () => {
    expect(toEstimateRow({ is_ingredient: false }, 'may contain')).toEqual({
      ok: false,
      reason: 'not_an_ingredient',
    });
  });

  it.each([
    ['not an object', 'high'],
    ['null', null],
    ['an unknown concern level', { ...valid, concern: 'severe' }],
    ['a missing note', { ...valid, note: undefined }],
    ['an empty purpose', { ...valid, purpose: '  ' }],
    ['an unknown kind', { ...valid, kind: 'maybe' }],
    ['sea groups that are not a list', { ...valid, sea_groups: 'coral' }],
  ])('rejects %s', (_label, raw) => {
    expect(toEstimateRow(raw, 'x')).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('SEA_GROUP_IDS', () => {
  it('covers every group the on-device database uses', () => {
    const used = new Set(INGREDIENTS.flatMap((ingredient) => ingredient.seaGroups));
    for (const group of used) expect(SEA_GROUP_IDS).toContain(group);
  });
});
