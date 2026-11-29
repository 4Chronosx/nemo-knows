import { SAMPLE_LABELS } from '../data/samples';
import { analyzeLabel } from '../domain/analyze';
import type { Analysis, Ingredient } from '../domain/types';
import { createScan, parseAnalysis, scanTitle, serializeAnalysis } from './scan-record';

const [chemical, mineral] = SAMPLE_LABELS;

/** The parts of an analysis a saved scan has to bring back exactly. */
function essentials(analysis: Analysis) {
  return {
    productName: analysis.productName,
    score: analysis.score,
    tier: analysis.tier,
    verdict: analysis.verdict,
    counts: analysis.counts,
    coverage: analysis.coverage,
    unknown: analysis.unknown,
    isEmpty: analysis.isEmpty,
    rated: analysis.rated.map((r) => ({
      id: r.ingredient.id,
      name: r.ingredient.name,
      concern: r.ingredient.concern,
      // The same groups, but parseIngredient puts them in the app's own order.
      seaGroups: [...r.ingredient.seaGroups].sort(),
      note: r.ingredient.note,
      estimated: Boolean(r.ingredient.estimated),
      kind: r.kind,
      position: r.position,
      percent: r.percent,
    })),
  };
}

const roundTrip = (analysis: Analysis) => parseAnalysis(serializeAnalysis(analysis));

describe('serializeAnalysis and parseAnalysis', () => {
  it.each(SAMPLE_LABELS)('bring back $name exactly', (label) => {
    const analysis = analyzeLabel(label.ingredients, label.name);
    const back = roundTrip(analysis);
    expect(back).not.toBeNull();
    expect(essentials(back as Analysis)).toEqual(essentials(analysis));
  });

  it('keeps the stated percentages and the label positions', () => {
    const back = roundTrip(analyzeLabel(chemical.ingredients)) as Analysis;
    const oxybenzone = back.rated.find((r) => r.ingredient.id === 'oxybenzone');
    expect(oxybenzone?.percent).toBe(6);
    expect(back.rated.map((r) => r.position)).toEqual(
      analyzeLabel(chemical.ingredients).rated.map((r) => r.position),
    );
  });

  it('keeps ratings that are estimates, and the names that were never rated', () => {
    const looked: Ingredient = {
      id: 'niacinamide',
      name: 'Niacinamide',
      aliases: ['niacinamide'],
      kind: 'inactive',
      purpose: 'Skin-conditioning vitamin',
      concern: 'moderate',
      seaGroups: ['fish'],
      note: 'A best guess.',
      estimated: true,
    };
    const analysis = analyzeLabel(
      'Water, Niacinamide, Hyaluronic Acid',
      undefined,
      new Map([['niacinamide', looked]]),
    );
    const back = roundTrip(analysis) as Analysis;
    expect(back.unknown).toEqual(['Hyaluronic Acid']);
    expect(back.rated.find((r) => r.ingredient.id === 'niacinamide')?.ingredient.estimated).toBe(
      true,
    );
    expect(back.coverage).toEqual(analysis.coverage);
  });

  it('brings back an analysis that has no score', () => {
    const back = roundTrip(analyzeLabel('Hyaluronic Acid')) as Analysis;
    expect(back.score).toBeNull();
    expect(back.tier).toBeNull();
    expect(back.unknown).toEqual(['Hyaluronic Acid']);
  });

  it('does not invent a product name', () => {
    const back = roundTrip(analyzeLabel(mineral.ingredients)) as Analysis;
    expect(back.productName).toBeUndefined();
  });

  describe('rejects a record it cannot trust', () => {
    const good = JSON.parse(serializeAnalysis(analyzeLabel(chemical.ingredients, 'Sunscreen')));
    const broken = (change: (record: any) => void) => {
      const copy = structuredClone(good);
      change(copy);
      return JSON.stringify(copy);
    };

    it.each([
      ['text that is not JSON', 'not json {'],
      ['an empty string', ''],
      ['null', 'null'],
      ['a list', '[]'],
      ['a different version', broken((r) => (r.v = 2))],
      ['no version', broken((r) => delete r.v)],
      ['no analysis', broken((r) => delete r.analysis)],
      ['a score above 100', broken((r) => (r.analysis.score = 101))],
      ['a score that is not a number', broken((r) => (r.analysis.score = '8'))],
      ['an unknown tier', broken((r) => (r.analysis.tier = 'angry'))],
      ['a verdict that is not text', broken((r) => (r.analysis.verdict = 5))],
      ['counts that are negative', broken((r) => (r.analysis.counts.high = -1))],
      ['missing counts', broken((r) => delete r.analysis.counts)],
      ['coverage that is not numbers', broken((r) => (r.analysis.coverage.total = 'many'))],
      ['rated that is not a list', broken((r) => (r.analysis.rated = {}))],
      ['an ingredient that is not usable', broken((r) => (r.analysis.rated[0].ingredient.concern = 'severe'))],
      ['an unknown ingredient kind', broken((r) => (r.analysis.rated[0].kind = 'maybe'))],
      ['a negative position', broken((r) => (r.analysis.rated[0].position = -1))],
      ['a percentage that is not a number', broken((r) => (r.analysis.rated[0].percent = 'six'))],
      ['unknown names that are not text', broken((r) => (r.analysis.unknown = [1]))],
      ['isEmpty that is not true or false', broken((r) => (r.analysis.isEmpty = 'no'))],
    ])('%s', (_label, json) => {
      expect(parseAnalysis(json)).toBeNull();
    });

    it('accepts the unbroken record, so the cases above are not failing for another reason', () => {
      expect(parseAnalysis(JSON.stringify(good))).not.toBeNull();
    });
  });
});

describe('createScan', () => {
  const meta = { id: 'scan-1', scannedAt: '2026-11-29T10:00:00.000Z' };

  it('makes a saved scan from a finished analysis', () => {
    const analysis = analyzeLabel(chemical.ingredients, chemical.name);
    const scan = createScan(analysis, { ...meta, source: 'barcode' });
    expect(scan).toMatchObject({
      id: 'scan-1',
      scannedAt: '2026-11-29T10:00:00.000Z',
      productName: chemical.name,
      score: analysis.score,
      tier: analysis.tier,
      source: 'barcode',
    });
    expect(scan?.analysis).toBe(analysis);
  });

  it('has nothing to save when no ingredient was rated, because there is no score', () => {
    expect(createScan(analyzeLabel('Hyaluronic Acid'), meta)).toBeNull();
    expect(createScan(analyzeLabel(''), meta)).toBeNull();
  });

  it('keeps only the sources it knows', () => {
    const analysis = analyzeLabel(mineral.ingredients);
    expect(createScan(analysis, { ...meta, source: 'label' })?.source).toBe('label');
    expect(createScan(analysis, { ...meta, source: 'something' })?.source).toBeUndefined();
    expect(createScan(analysis, meta)?.source).toBeUndefined();
  });

  it('leaves the product name out when there is none', () => {
    const scan = createScan(analyzeLabel(mineral.ingredients), meta);
    expect(scan && 'productName' in scan).toBe(false);
  });
});

describe('scanTitle', () => {
  it('is the product name when there is one', () => {
    expect(scanTitle({ productName: 'Sample Sunscreen' })).toBe('Sample Sunscreen');
  });

  it.each([
    ['barcode', 'Scanned product'],
    ['label', 'Label photo'],
    [undefined, 'Pasted ingredients'],
  ] as const)('falls back for source %s', (source, title) => {
    expect(scanTitle({ source })).toBe(title);
  });

  it('treats a blank name as no name', () => {
    expect(scanTitle({ productName: '   ', source: 'label' })).toBe('Label photo');
  });
});
