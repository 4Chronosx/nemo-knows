import {
  buildToxicitySql,
  createToxicityAggregator,
  formatCas,
  type ToxicityRow,
} from './build-ecotox.ts';

type Rec = Record<string, string>;

// A row shaped like the ECOTOX aquatic CSV (only the columns the script reads).
const result = (overrides: Rec = {}): Rec => ({
  TEST_CAS: '131577',
  CHEM_PRIMARY_NAME: 'Oxybenzone',
  ENDPOINT: 'LC50',
  CONC1_MEAN_STD: '0.5',
  CONC1_MEAN_STD_OP: '',
  CONC1_UNITS_STD: 'mg/L',
  // By default the organism is a fish.
  KINGDOM: 'Animalia',
  PHYLUM_DIVISION: 'Chordata',
  SUBPHYLUM_DIV: 'Vertebrata',
  SUPERCLASS: 'Osteichthyes',
  CLASS: 'Actinopterygii',
  ...overrides,
});

const algae = { KINGDOM: 'Plantae', PHYLUM_DIVISION: 'Chlorophyta', SUBPHYLUM_DIV: '', SUPERCLASS: '', CLASS: 'Chlorophyceae' };
const coral = { KINGDOM: 'Animalia', PHYLUM_DIVISION: 'Cnidaria', SUBPHYLUM_DIV: '', SUPERCLASS: '', CLASS: 'Anthozoa' };
const insect = { KINGDOM: 'Animalia', PHYLUM_DIVISION: 'Arthropoda', SUBPHYLUM_DIV: 'Hexapoda', SUPERCLASS: '', CLASS: 'Insecta' };

function summarise(records: Rec[]) {
  const aggregator = createToxicityAggregator();
  for (const record of records) aggregator.add(record);
  return aggregator.rows();
}

describe('formatCas', () => {
  it.each([
    ['131577', '131-57-7'],
    ['50000', '50-00-0'],
    ['51630581', '51630-58-1'],
  ])('writes %s as %s', (digits, cas) => {
    expect(formatCas(digits)).toBe(cas);
  });

  it.each([
    ['a wrong check digit', '131578'],
    ['too few digits', '1234'],
    ['letters', 'NOCAS131577'],
    ['hyphens already', '131-57-7'],
    ['nothing', ''],
  ])('rejects %s', (_label, value) => {
    expect(formatCas(value)).toBeNull();
  });
});

describe('createToxicityAggregator', () => {
  it('turns one usable result into a row for its CAS number', () => {
    expect(summarise([result()])).toEqual([
      {
        cas: '131-57-7',
        name: 'Oxybenzone',
        lowestMgPerL: 0.5,
        medianMgPerL: 0.5,
        results: 1,
        seaGroups: ['fish'],
      },
    ]);
  });

  describe('sea-life groups', () => {
    const groupsOf = (records: Rec[]) => summarise(records)[0].seaGroups;

    it('tags a group whose own median result is at or below 10 mg/L, boundary included', () => {
      expect(groupsOf([result({ CONC1_MEAN_STD: '10' })])).toEqual(['fish']);
      expect(groupsOf([result({ CONC1_MEAN_STD: '10.5' })])).toEqual([]);
    });

    it('judges each group on its own results, not on the chemical as a whole', () => {
      const records = [
        result({ CONC1_MEAN_STD: '0.5' }),
        result({ ...algae, CONC1_MEAN_STD: '50' }),
        result({ ...algae, CONC1_MEAN_STD: '80' }),
      ];
      expect(groupsOf(records)).toEqual(['fish']);
    });

    it('uses the median of a group’s results', () => {
      const tagged = [5, 8].map((v) => result({ ...algae, CONC1_MEAN_STD: String(v) }));
      const untagged = [5, 20].map((v) => result({ ...algae, CONC1_MEAN_STD: String(v) }));
      expect(groupsOf(tagged)).toEqual(['algae']);
      expect(groupsOf(untagged)).toEqual([]);
    });

    it('lists groups in the app’s order, whatever order the results came in', () => {
      const records = [
        result({ ...algae, CONC1_MEAN_STD: '1' }),
        result({ CONC1_MEAN_STD: '1' }),
        result({ ...coral, CONC1_MEAN_STD: '1' }),
      ];
      expect(groupsOf(records)).toEqual(['coral', 'fish', 'algae']);
    });

    it('counts organisms without a group toward the chemical’s numbers but not its groups', () => {
      const rows = summarise([result({ ...insect, CONC1_MEAN_STD: '0.1' })]);
      expect(rows[0]).toMatchObject({ lowestMgPerL: 0.1, results: 1, seaGroups: [] });
    });
  });

  it('reports the lowest and the median across a chemical’s results', () => {
    const rows = summarise(['9', '0.2', '5'].map((value) => result({ CONC1_MEAN_STD: value })));
    expect(rows[0]).toMatchObject({ lowestMgPerL: 0.2, medianMgPerL: 5, results: 3 });
  });

  it('takes the middle of the two middle values when the count is even', () => {
    const rows = summarise(['1', '2', '4', '10'].map((value) => result({ CONC1_MEAN_STD: value })));
    expect(rows[0]).toMatchObject({ medianMgPerL: 3, results: 4 });
  });

  it('keeps LC50 and EC50 results, including starred variants, and nothing else', () => {
    const rows = summarise([
      result({ ENDPOINT: 'EC50', CONC1_MEAN_STD: '2' }),
      result({ ENDPOINT: 'EC50*', CONC1_MEAN_STD: '3' }),
      result({ ENDPOINT: 'NOEC', CONC1_MEAN_STD: '0.001' }),
      result({ ENDPOINT: 'LOEC', CONC1_MEAN_STD: '0.001' }),
      result({ ENDPOINT: 'LT50', CONC1_MEAN_STD: '0.001' }),
      result({ ENDPOINT: '', CONC1_MEAN_STD: '0.001' }),
    ]);
    expect(rows[0]).toMatchObject({ lowestMgPerL: 2, results: 2 });
  });

  it.each(['ug/L', 'AI mg/L', 'mg/kg food', '%', ''])('ignores results in the unit "%s"', (unit) => {
    expect(summarise([result({ CONC1_UNITS_STD: unit })])).toEqual([]);
  });

  it.each(['>', '>=', '<', '<='])('ignores a result qualified with "%s", which is a bound not a measurement', (op) => {
    expect(summarise([result({ CONC1_MEAN_STD_OP: op })])).toEqual([]);
  });

  it('keeps an approximate result', () => {
    expect(summarise([result({ CONC1_MEAN_STD_OP: '~' })])).toHaveLength(1);
  });

  it.each(['', '0', '-4', 'abc', 'NR', 'Infinity'])('ignores the concentration "%s"', (value) => {
    expect(summarise([result({ CONC1_MEAN_STD: value })])).toEqual([]);
  });

  it('ignores results whose CAS number is missing or invalid', () => {
    const rows = summarise([result({ TEST_CAS: '' }), result({ TEST_CAS: '131578' })]);
    expect(rows).toEqual([]);
  });

  it('keeps chemicals apart and lists them in CAS order', () => {
    const rows = summarise([
      result({ TEST_CAS: '98920', CHEM_PRIMARY_NAME: 'Niacinamide' }),
      result(),
    ]);
    expect(rows.map((row) => row.cas)).toEqual(['131-57-7', '98-92-0']);
  });

  it('uses the first non-empty chemical name it sees', () => {
    const rows = summarise([
      result({ CHEM_PRIMARY_NAME: '' }),
      result({ CHEM_PRIMARY_NAME: 'Oxybenzone' }),
      result({ CHEM_PRIMARY_NAME: 'Another name' }),
    ]);
    expect(rows[0].name).toBe('Oxybenzone');
  });
});

describe('buildToxicitySql', () => {
  const row = (cas: string, overrides: Partial<ToxicityRow> = {}): ToxicityRow => ({
    cas,
    name: 'Test chemical',
    lowestMgPerL: 0.5,
    medianMgPerL: 2,
    results: 3,
    seaGroups: [],
    ...overrides,
  });
  const inserts = (sql: string) => sql.match(/^insert into /gm) ?? [];

  it('writes a row as plain SQL values', () => {
    expect(buildToxicitySql([row('131-57-7', { name: 'Oxybenzone', seaGroups: ['coral', 'fish'] })])).toContain(
      "('131-57-7', 'Oxybenzone', 0.5, 2, 3, array['coral', 'fish']::text[])",
    );
  });

  it('writes an empty group list as an empty array', () => {
    expect(buildToxicitySql([row('50-00-0')])).toContain("3, array[]::text[])");
  });

  it('escapes single quotes so a chemical name can never break out of its string', () => {
    expect(buildToxicitySql([row('50-00-0', { name: "4,4'-X" })])).toContain("'4,4''-X'");
  });

  it('refreshes rows that already exist, so it is safe to re-run on a newer pull', () => {
    expect(buildToxicitySql([row('50-00-0')])).toMatch(
      /on conflict \(cas\) do update set name = excluded\.name, lowest_mg_per_l = excluded\.lowest_mg_per_l, median_mg_per_l = excluded\.median_mg_per_l, results = excluded\.results, sea_groups = excluded\.sea_groups;\n$/,
    );
  });

  it('splits the rows into batches, each row appearing exactly once', () => {
    const cas = ['50-00-0', '50-01-1', '50-02-2', '50-03-3', '50-04-4'];
    const sql = buildToxicitySql(cas.map((c) => row(c)), 2);
    expect(inserts(sql)).toHaveLength(3);
    for (const c of cas) expect(sql.match(new RegExp(`\\('${c}'`, 'g'))).toHaveLength(1);
  });

  it('credits the EPA ECOTOX Knowledgebase and says what the numbers are', () => {
    const sql = buildToxicitySql([row('50-00-0')]);
    expect(sql).toContain('ECOTOX');
    expect(sql).toContain('LC50');
  });

  it('writes no insert when there are no rows', () => {
    expect(inserts(buildToxicitySql([]))).toHaveLength(0);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses to write %s into the database',
    (bad) => {
      expect(() => buildToxicitySql([row('50-00-0', { lowestMgPerL: bad })])).toThrow(/50-00-0/);
    },
  );
});
