import { findRegulations, REGULATIONS, type RegulationEntry } from './regulations.ts';

const entry = (overrides: Partial<RegulationEntry> = {}): RegulationEntry => ({
  names: ['Oxybenzone', 'Benzophenone-3'],
  region: 'Testland',
  summary: 'Sunscreens containing it are banned.',
  source: 'https://example.org/law',
  seaGroups: ['coral'],
  ...overrides,
});

describe('findRegulations', () => {
  it('returns the region and summary when a name is on the list', () => {
    expect(findRegulations(['oxybenzone'], [entry()])).toEqual([
      { region: 'Testland', summary: 'Sunscreens containing it are banned.', seaGroups: ['coral'] },
    ]);
  });

  it('ignores case and extra spaces, in both the label name and the list', () => {
    const list = [entry({ names: ['  4-Methylbenzylidene   Camphor '] })];
    expect(findRegulations(['4-METHYLBENZYLIDENE CAMPHOR'], list)).toHaveLength(1);
  });

  it('treats hyphens and spaces alike, so a normalised name still matches', () => {
    expect(findRegulations(['benzophenone 3'], [entry()])).toHaveLength(1);
    expect(findRegulations(['ethylhexyl-methoxycinnamate'], [entry({ names: ['Ethylhexyl Methoxycinnamate'] })])).toHaveLength(1);
  });

  it('matches when any of the given names is on the list', () => {
    expect(findRegulations(['some trade name', 'benzophenone-3'], [entry()])).toHaveLength(1);
  });

  it('returns nothing for a name that is not on the list', () => {
    expect(findRegulations(['niacinamide'], [entry()])).toEqual([]);
  });

  it('returns nothing when no names are given', () => {
    expect(findRegulations([], [entry()])).toEqual([]);
  });

  it.each(['oxybenzone-free', 'polyoxybenzone', 'benzophenone-30', 'oxybenzone (and) water'])(
    'does not match the longer name "%s"',
    (name) => {
      expect(findRegulations([name], [entry()])).toEqual([]);
    },
  );

  it('returns one hit per region when several regions restrict the ingredient', () => {
    const list = [entry({ region: 'Testland' }), entry({ region: 'Otherland' })];
    expect(findRegulations(['oxybenzone'], list).map((hit) => hit.region)).toEqual([
      'Testland',
      'Otherland',
    ]);
  });

  it('returns a single hit when several of the given names match the same entry', () => {
    expect(findRegulations(['oxybenzone', 'benzophenone-3'], [entry()])).toHaveLength(1);
  });
});

describe('REGULATIONS', () => {
  const regionsFor = (name: string) =>
    findRegulations([name], REGULATIONS).map((hit) => hit.region);

  it('restricts oxybenzone and octinoxate in Hawaii (Act 104)', () => {
    expect(regionsFor('oxybenzone')).toContain('Hawaii');
    expect(regionsFor('octinoxate')).toContain('Hawaii');
  });

  it('knows common alternative names for the same ingredients', () => {
    expect(regionsFor('benzophenone-3')).toContain('Hawaii');
    expect(regionsFor('ethylhexyl methoxycinnamate')).toContain('Hawaii');
  });

  it('says which sea life the restrictions protect: the reef laws name coral', () => {
    const hits = findRegulations(['oxybenzone'], REGULATIONS);
    expect(hits.length).toBeGreaterThan(0);
    for (const hit of hits) expect(hit.seaGroups).toContain('coral');
  });

  it('lists the protected groups on every entry', () => {
    for (const item of REGULATIONS) expect(item.seaGroups.length).toBeGreaterThan(0);
  });

  it('does not list ingredients that are not restricted', () => {
    expect(regionsFor('niacinamide')).toEqual([]);
    expect(regionsFor('zinc oxide')).toEqual([]);
  });

  it('gives every entry a name, a region, a summary and an https source', () => {
    expect(REGULATIONS.length).toBeGreaterThan(0);
    for (const item of REGULATIONS) {
      expect(item.names.length).toBeGreaterThan(0);
      expect(item.region).not.toBe('');
      expect(item.summary).not.toBe('');
      expect(item.source).toMatch(/^https:\/\//);
    }
  });
});
