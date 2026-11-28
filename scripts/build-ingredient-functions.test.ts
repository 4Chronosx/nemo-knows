import {
  buildFunctionsSql,
  distillFunctions,
  type FunctionRow,
  type Taxonomy,
} from './build-ingredient-functions.ts';

// Shaped like entries in the Open Beauty Facts file ingredients-cosing-obf.json.
const taxonomy: Taxonomy = {
  'en:benzophenone-3': {
    name: { en: 'BENZOPHENONE-3' },
    'inn-name': { en: 'oxybenzone' },
    cas: { en: '131-57-7' },
    inci_functions: { en: 'en:uv-absorber, en:uv-filter' },
  },
  'en:parfum': {
    name: { en: 'PARFUM' },
    inci_functions: { en: 'en:deodorant, en:masking, en:perfuming' },
  },
};

describe('distillFunctions', () => {
  it('turns a taxonomy entry into a row to match names, CAS numbers and functions against', () => {
    expect(distillFunctions(taxonomy)[0]).toEqual({
      id: 'benzophenone-3',
      names: ['benzophenone 3', 'oxybenzone'],
      cas: ['131-57-7'],
      functions: ['uv-absorber', 'uv-filter'],
    });
  });

  it('gives an entry without a CAS number an empty list', () => {
    expect(distillFunctions(taxonomy).find((row) => row.id === 'parfum')).toMatchObject({
      cas: [],
      functions: ['deodorant', 'masking', 'perfuming'],
    });
  });

  it('skips entries with no functions and keys that are not ingredients', () => {
    const rows = distillFunctions({
      ...taxonomy,
      'en:no-functions': { name: { en: 'NO FUNCTIONS' }, cas: { en: '50-00-0' } },
      'en:blank-functions': { name: { en: 'BLANK' }, inci_functions: { en: ' ' } },
      unii: { en: 'stray metadata' },
    });
    expect(rows.map((row) => row.id)).toEqual(['benzophenone-3', 'parfum']);
  });

  it.each([
    ['a list', '65997-13-9 / 8050-31-5', ['65997-13-9', '8050-31-5']],
    ['a trailing note', '9005-00-9 -Generic-', ['9005-00-9']],
    ['no CAS number in it', 'n/a', []],
  ])('reads CAS numbers from %s', (_label, value, expected) => {
    const rows = distillFunctions({
      'en:x': { inci_functions: { en: 'en:solvent' }, cas: { en: value } },
    });
    expect(rows[0].cas).toEqual(expected);
  });

  it('drops annotations such as [USAN:JAN] from INN names', () => {
    const rows = distillFunctions({
      'en:sodium-hyaluronate': {
        name: { en: 'SODIUM HYALURONATE' },
        'inn-name': { en: 'Hyaluronate Sodium [USAN:JAN]' },
        inci_functions: { en: 'en:humectant' },
      },
    });
    expect(rows[0].names).toEqual(['sodium hyaluronate', 'hyaluronate sodium']);
  });

  it('keeps only well-formed function names, once each', () => {
    const rows = distillFunctions({
      'en:x': {
        inci_functions: { en: 'en:masking, en:masking, not a function!, humectant, EN:Solvent' },
      },
    });
    expect(rows[0].functions).toEqual(['masking', 'humectant', 'solvent']);
  });

  it('returns rows in a stable order, whatever order the file lists them in', () => {
    const rows = distillFunctions({
      'en:b': { inci_functions: { en: 'en:solvent' } },
      'en:a': { inci_functions: { en: 'en:solvent' } },
    });
    expect(rows.map((row) => row.id)).toEqual(['a', 'b']);
  });
});

describe('buildFunctionsSql', () => {
  const row = (id: string, overrides: Partial<FunctionRow> = {}): FunctionRow => ({
    id,
    names: [id],
    cas: ['50-00-0'],
    functions: ['solvent'],
    ...overrides,
  });
  const inserts = (sql: string) => sql.match(/^insert into /gm) ?? [];

  it('escapes single quotes so third-party text can never break out of its string', () => {
    const sql = buildFunctionsSql([row("o'brien", { names: ["o'brien oil"] })]);
    expect(sql).toContain("('o''brien', array['o''brien oil']::text[]");
  });

  it('refreshes rows that already exist, so it is safe to re-run on newer data', () => {
    expect(buildFunctionsSql([row('a')])).toMatch(
      /on conflict \(id\) do update set names = excluded\.names, cas = excluded\.cas, functions = excluded\.functions;\n$/,
    );
  });

  it('splits the rows into batches, each row appearing exactly once', () => {
    const sql = buildFunctionsSql(['a', 'b', 'c', 'd', 'e'].map((id) => row(id)), 2);
    expect(inserts(sql)).toHaveLength(3);
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      expect(sql.match(new RegExp(`\\('${id}', array`, 'g'))).toHaveLength(1);
    }
  });

  it('credits Open Beauty Facts and its licence in the file header', () => {
    const sql = buildFunctionsSql([row('a')]);
    expect(sql).toContain('Open Beauty Facts');
    expect(sql).toContain('ODbL');
  });

  it('writes no insert when there are no rows', () => {
    expect(inserts(buildFunctionsSql([]))).toHaveLength(0);
  });
});
