import {
  type FactDeps,
  type FunctionRecord,
  retrieveFacts,
  SOURCE_NAMES,
  type ToxicityRecord,
} from './fact-retriever.ts';
import type { RegulationEntry } from './regulations.ts';

const oxybenzoneFunctions: FunctionRecord = {
  id: 'benzophenone-3',
  names: ['benzophenone 3', 'oxybenzone'],
  cas: ['131-57-7'],
  functions: ['uv-absorber', 'uv-filter'],
};

const toxicity = (overrides: Partial<ToxicityRecord> = {}): ToxicityRecord => ({
  cas: '131-57-7',
  name: '(2-Hydroxy-4-methoxyphenyl)phenylmethanone',
  lowestMgPerL: 0.00139,
  medianMgPerL: 0.705,
  results: 34,
  seaGroups: ['coral', 'fish'],
  ...overrides,
});

function deps(overrides: Partial<FactDeps> = {}): FactDeps & {
  resolveChemical: jest.Mock;
  findFunctions: jest.Mock;
  findToxicity: jest.Mock;
} {
  return {
    resolveChemical: jest.fn(async () => ({ cid: 4632, cas: ['131-57-7'] })),
    findFunctions: jest.fn(async () => [oxybenzoneFunctions]),
    findToxicity: jest.fn(async () => [toxicity()]),
    ...overrides,
  } as never;
}

const failing = (message: string) =>
  jest.fn(async () => {
    throw new Error(message);
  });

const noRegulations: RegulationEntry[] = [];

describe('retrieveFacts', () => {
  it('gathers identity, functions, toxicity and regulations into one fact sheet', async () => {
    const { facts, failedSources } = await retrieveFacts('Oxybenzone', deps());
    expect(failedSources).toEqual([]);
    expect(facts.cosmeticFunctions).toEqual(['uv-absorber', 'uv-filter']);
    expect(facts.aquaticToxicity).toEqual({ lowestMgPerL: 0.00139, medianMgPerL: 0.705, results: 34 });
    expect(facts.regulations?.map((hit) => hit.region)).toEqual(
      expect.arrayContaining(['Hawaii', 'Palau', 'Thailand']),
    );
    expect(facts.sources).toEqual([
      SOURCE_NAMES.pubchem,
      SOURCE_NAMES.functions,
      SOURCE_NAMES.toxicity,
      SOURCE_NAMES.regulations,
    ]);
  });

  describe('sea-life groups', () => {
    const regulated = (seaGroups: RegulationEntry['seaGroups']): RegulationEntry[] => [
      { names: ['x'], region: 'Testland', summary: 'Banned.', source: 'https://example.org', seaGroups },
    ];

    it('combines the groups its toxicity results are sensitive in with the groups a regulation protects', async () => {
      const d = deps({ findToxicity: jest.fn(async () => [toxicity({ seaGroups: ['algae', 'fish'] })]) });
      const { facts } = await retrieveFacts('x', d, regulated(['coral']));
      expect(facts.seaGroups).toEqual(['coral', 'fish', 'algae']);
    });

    it('lists each group once, in the app’s order', async () => {
      const d = deps({ findToxicity: jest.fn(async () => [toxicity({ seaGroups: ['fish', 'coral'] })]) });
      const { facts } = await retrieveFacts('x', d, regulated(['coral']));
      expect(facts.seaGroups).toEqual(['coral', 'fish']);
    });

    it('takes the groups from a regulation alone when there is no toxicity data', async () => {
      const d = deps({ findToxicity: jest.fn(async () => []) });
      const { facts } = await retrieveFacts('x', d, regulated(['coral']));
      expect(facts.seaGroups).toEqual(['coral']);
    });

    it('uses the groups of the toxicity row it chose, not of every row', async () => {
      const d = deps({
        findToxicity: jest.fn(async () => [
          toxicity({ cas: '111-11-1', results: 3, seaGroups: ['coral'] }),
          toxicity({ cas: '222-22-2', results: 40, seaGroups: ['algae'] }),
        ]),
      });
      const { facts } = await retrieveFacts('x', d, noRegulations);
      expect(facts.seaGroups).toEqual(['algae']);
    });

    it('leaves the field out when no source names a group', async () => {
      const d = deps({ findToxicity: jest.fn(async () => [toxicity({ seaGroups: [] })]) });
      const { facts } = await retrieveFacts('x', d, noRegulations);
      expect(facts).not.toHaveProperty('seaGroups');
    });
  });

  it('looks toxicity up by the CAS numbers PubChem found and functions by name and CAS', async () => {
    const d = deps();
    await retrieveFacts('Benzophenone-3', d);
    expect(d.findToxicity).toHaveBeenCalledWith(['131-57-7']);
    expect(d.findFunctions).toHaveBeenCalledWith(['benzophenone 3'], ['131-57-7']);
  });

  it('returns an empty fact sheet for an ingredient no source knows', async () => {
    const d = deps({
      resolveChemical: jest.fn(async () => null),
      findFunctions: jest.fn(async () => []),
    });
    const { facts, failedSources } = await retrieveFacts('fragrance', d, noRegulations);
    expect(facts).toEqual({ sources: [] });
    expect(failedSources).toEqual([]);
    expect(d.findToxicity).not.toHaveBeenCalled();
  });

  it('does not list a source that contributed nothing', async () => {
    const d = deps({ findToxicity: jest.fn(async () => []) });
    const { facts } = await retrieveFacts('zzz', d, noRegulations);
    expect(facts.sources).toEqual([SOURCE_NAMES.pubchem, SOURCE_NAMES.functions]);
    expect(facts.aquaticToxicity).toBeUndefined();
  });

  it('checks the regulation list under the official name found through the CAS number', async () => {
    // The label says "label alias"; PubChem links that to CAS 131-57-7; the function table
    // knows that CAS number under its INCI name "Rare Name", which is what the list names.
    const list: RegulationEntry[] = [
      {
        names: ['Rare Name'],
        region: 'Testland',
        summary: 'Banned.',
        source: 'https://example.org',
        seaGroups: ['coral'],
      },
    ];
    const d = deps({
      findFunctions: jest.fn(async () => [{ ...oxybenzoneFunctions, names: ['rare name'] }]),
    });
    const { facts } = await retrieveFacts('label alias', d, list);
    expect(facts.regulations).toEqual([
      { region: 'Testland', summary: 'Banned.', seaGroups: ['coral'] },
    ]);
  });

  describe('when a source fails', () => {
    it('reports PubChem as failed, skips the toxicity lookup, and still uses the other sources', async () => {
      const d = deps({ resolveChemical: failing('PubChem responded 503') });
      const { facts, failedSources } = await retrieveFacts('Oxybenzone', d);
      expect(failedSources).toEqual([SOURCE_NAMES.pubchem]);
      expect(d.findToxicity).not.toHaveBeenCalled();
      expect(facts.cosmeticFunctions).toBeDefined();
      expect(facts.regulations).toBeDefined();
      expect(facts.sources).not.toContain(SOURCE_NAMES.pubchem);
    });

    it('reports the function table as failed and keeps toxicity', async () => {
      const d = deps({ findFunctions: failing('db down') });
      const { facts, failedSources } = await retrieveFacts('Oxybenzone', d);
      expect(failedSources).toEqual([SOURCE_NAMES.functions]);
      expect(facts.cosmeticFunctions).toBeUndefined();
      expect(facts.aquaticToxicity).toBeDefined();
    });

    it('reports the toxicity table as failed and keeps functions', async () => {
      const d = deps({ findToxicity: failing('db down') });
      const { facts, failedSources } = await retrieveFacts('Oxybenzone', d);
      expect(failedSources).toEqual([SOURCE_NAMES.toxicity]);
      expect(facts.aquaticToxicity).toBeUndefined();
      expect(facts.cosmeticFunctions).toBeDefined();
    });

    it('can report several failures at once and still returns a fact sheet', async () => {
      const d = deps({
        resolveChemical: failing('x'),
        findFunctions: failing('y'),
      });
      const { facts, failedSources } = await retrieveFacts('Oxybenzone', d, noRegulations);
      expect(failedSources).toEqual([SOURCE_NAMES.pubchem, SOURCE_NAMES.functions]);
      expect(facts).toEqual({ sources: [] });
    });
  });

  describe('when several rows match', () => {
    it('uses the toxicity row with the most results', async () => {
      const d = deps({
        resolveChemical: jest.fn(async () => ({ cid: 1, cas: ['111-11-1', '222-22-2'] })),
        findToxicity: jest.fn(async () => [
          toxicity({ cas: '111-11-1', lowestMgPerL: 0.001, results: 3 }),
          toxicity({ cas: '222-22-2', lowestMgPerL: 5, results: 40 }),
        ]),
      });
      const { facts } = await retrieveFacts('x', d, noRegulations);
      expect(facts.aquaticToxicity).toMatchObject({ lowestMgPerL: 5, results: 40 });
    });

    it('breaks a tie on result count by taking the lower (more cautious) value', async () => {
      const d = deps({
        findToxicity: jest.fn(async () => [
          toxicity({ cas: '111-11-1', lowestMgPerL: 4, results: 10 }),
          toxicity({ cas: '222-22-2', lowestMgPerL: 2, results: 10 }),
        ]),
      });
      const { facts } = await retrieveFacts('x', d, noRegulations);
      expect(facts.aquaticToxicity?.lowestMgPerL).toBe(2);
    });

    it('prefers the function row that matches the name over one that only shares a CAS number', async () => {
      const byCas: FunctionRecord = { id: 'a-cas-only', names: ['other'], cas: ['131-57-7'], functions: ['solvent'] };
      const byName: FunctionRecord = { id: 'z-by-name', names: ['x'], cas: [], functions: ['humectant'] };
      const d = deps({ findFunctions: jest.fn(async () => [byCas, byName]) });
      const { facts } = await retrieveFacts('x', d, noRegulations);
      expect(facts.cosmeticFunctions).toEqual(['humectant']);
    });

    it('breaks a function tie by id, so the answer never depends on row order', async () => {
      const a: FunctionRecord = { id: 'a', names: ['x'], cas: [], functions: ['solvent'] };
      const b: FunctionRecord = { id: 'b', names: ['x'], cas: [], functions: ['humectant'] };
      const forward = await retrieveFacts('x', deps({ findFunctions: jest.fn(async () => [a, b]) }), noRegulations);
      const backward = await retrieveFacts('x', deps({ findFunctions: jest.fn(async () => [b, a]) }), noRegulations);
      expect(forward.facts.cosmeticFunctions).toEqual(backward.facts.cosmeticFunctions);
    });
  });
});
