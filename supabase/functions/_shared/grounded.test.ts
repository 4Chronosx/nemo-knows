import type { FactSheet } from './facts.ts';
import { toRulesRow } from './grounded.ts';

const facts: FactSheet = {
  cosmeticFunctions: ['uv-absorber', 'uv-filter'],
  aquaticToxicity: { lowestMgPerL: 0.00139, medianMgPerL: 0.705, results: 34 },
  seaGroups: ['coral', 'fish'],
  sources: ['PubChem', 'Open Beauty Facts (CosIng)', 'EPA ECOTOX'],
};
const rating = { concern: 'high' as const, reason: 'Lowest aquatic LC50/EC50 is 0.00139 mg/L.' };
const answer = { note: 'Very toxic to corals in lab tests, even at tiny amounts.' };

const build = (overrides: Partial<Parameters<typeof toRulesRow>[0]> = {}) =>
  toRulesRow({ key: 'oxybenzone', name: 'Oxybenzone', facts, rating, answer, ...overrides });

describe('toRulesRow', () => {
  it('builds a cacheable row from the rating, the facts and the model’s explanation', () => {
    expect(build()).toEqual({
      ok: true,
      row: {
        id: expect.stringMatching(/^rules-oxybenzone-[a-z0-9]+$/),
        name: 'Oxybenzone',
        lookup_key: 'oxybenzone',
        aliases: ['oxybenzone'],
        excludes: [],
        kind: 'active',
        purpose: 'UV absorber, UV filter',
        concern: 'high',
        sea_groups: ['coral', 'fish'],
        note: 'Very toxic to corals in lab tests, even at tiny amounts.',
        sources: ['PubChem', 'Open Beauty Facts (CosIng)', 'EPA ECOTOX'],
        rating_origin: 'rules',
      },
    });
  });

  it('takes the rating, sources, origin, kind, purpose and id from code, whatever the model claims', () => {
    const result = build({
      answer: {
        ...answer,
        concern: 'low',
        sources: ['made-up'],
        rating_origin: 'seed',
        kind: 'inactive',
        purpose: 'Something else',
        id: 'water',
        excludes: ['water'],
        aliases: ['water'],
      },
    });
    expect(result.ok && result.row).toMatchObject({
      concern: 'high',
      sources: facts.sources,
      rating_origin: 'rules',
      kind: 'active',
      purpose: 'UV absorber, UV filter',
      excludes: [],
      aliases: ['oxybenzone'],
    });
    expect(result.ok && result.row.id).toMatch(/^rules-/);
  });

  it('takes the sea-life groups from the facts, never from the model', () => {
    const result = build({ answer: { ...answer, sea_groups: ['mammal', 'people', 'dragons'] } });
    expect(result.ok && result.row.sea_groups).toEqual(['coral', 'fish']);
  });

  it('gives no sea-life groups when the facts name none', () => {
    const result = build({ facts: { ...facts, seaGroups: undefined } });
    expect(result.ok && result.row.sea_groups).toEqual([]);
  });

  it('accepts an explanation that is only a note', () => {
    expect(build({ answer: { note: 'Fine.' } }).ok).toBe(true);
  });

  it('trims a long note rather than rejecting it', () => {
    const result = build({ answer: { ...answer, note: ` ${'n'.repeat(900)} ` } });
    expect(result.ok && result.row.note).toHaveLength(300);
  });

  it('uses a generic purpose and an inactive kind when no function is known', () => {
    const result = build({ facts: { ...facts, cosmeticFunctions: undefined } });
    expect(result.ok && result.row).toMatchObject({ kind: 'inactive', purpose: 'Cosmetic ingredient' });
  });

  it('falls back to the cache key when the name is empty, and trims a long name', () => {
    const blank = build({ name: '   ' });
    expect(blank.ok && blank.row.name).toBe('oxybenzone');
    const long = build({ name: 'N'.repeat(200) });
    expect(long.ok && long.row.name).toHaveLength(80);
  });

  it('gives different ids to keys that read alike once punctuation is dropped', () => {
    const a = build({ key: 'a b' });
    const b = build({ key: 'a-b' });
    expect(a.ok && b.ok && a.row.id !== b.row.id).toBe(true);
  });

  it.each([
    ['no note', {}],
    ['an empty note', { note: '  ' }],
    ['a note that is not text', { note: 42 }],
    ['an array', []],
    ['null', null],
    ['text', 'hello'],
  ])('rejects an answer with %s', (_label, bad) => {
    expect(build({ answer: bad })).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects a key that cannot become an id', () => {
    expect(build({ key: '!!!' })).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects facts that name no source, since a rules rating must say where it came from', () => {
    expect(build({ facts: { ...facts, sources: [] } })).toEqual({ ok: false, reason: 'invalid' });
  });
});
