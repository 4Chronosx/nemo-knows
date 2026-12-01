import {
  confirmReport,
  newReport,
  parseReportPrefill,
  reportPrefillParams,
  validateReport,
} from './report';

const at = new Date(2026, 10, 29, 15, 0);

describe('validateReport', () => {
  it('accepts a product name and an ingredient list, trimmed', () => {
    expect(validateReport('  Reef Cream ', '  Water, Zinc Oxide ')).toEqual({
      ok: true,
      productName: 'Reef Cream',
      ingredients: 'Water, Zinc Oxide',
    });
  });

  it('rejects an empty product name with a friendly message', () => {
    const result = validateReport('   ', 'Water');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/product name/i);
  });

  it('rejects an empty ingredient list with a friendly message', () => {
    const result = validateReport('Reef Cream', '');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/ingredient/i);
  });

  it('rejects both being empty', () => {
    expect(validateReport('', '').ok).toBe(false);
  });
});

describe('newReport', () => {
  it('starts pending, with the reporter counting as the first confirmation', () => {
    expect(newReport('r1', 'Reef Cream', 'Water, Zinc Oxide', at)).toEqual({
      id: 'r1',
      productName: 'Reef Cream',
      ingredients: 'Water, Zinc Oxide',
      votes: 1,
      confirmed: false,
      createdAt: at.toISOString(),
    });
  });
});

describe('confirmReport', () => {
  it('adds one vote and marks the report as confirmed by this person', () => {
    const next = confirmReport(newReport('r1', 'Reef Cream', 'Water', at));
    expect(next.votes).toBe(2);
    expect(next.confirmed).toBe(true);
  });

  it('allows only one vote per report', () => {
    const once = confirmReport(newReport('r1', 'Reef Cream', 'Water', at));
    expect(confirmReport(once)).toBe(once);
    expect(confirmReport(confirmReport(once)).votes).toBe(2);
  });

  it('does not change the report it is given', () => {
    const report = newReport('r1', 'Reef Cream', 'Water', at);
    confirmReport(report);
    expect(report.votes).toBe(1);
    expect(report.confirmed).toBe(false);
  });
});

describe('report prefill', () => {
  it('turns a product name and unknown names into route parameters and back', () => {
    const params = reportPrefillParams('Reef Cream', ['Sodium Hyaluronate', 'Xylitylglucoside']);
    expect(params.product).toBe('Reef Cream');
    expect(params.unknown).toBe('Sodium Hyaluronate, Xylitylglucoside');
    expect(parseReportPrefill(params)).toEqual({
      productName: 'Reef Cream',
      ingredients: 'Sodium Hyaluronate, Xylitylglucoside',
    });
  });

  it('gives an empty name when the scan had none', () => {
    expect(reportPrefillParams(undefined, ['X']).product).toBe('');
  });

  it('reads a repeated parameter as its first value and anything else as empty', () => {
    expect(parseReportPrefill({ product: ['A', 'B'], unknown: 'C' })).toEqual({
      productName: 'A',
      ingredients: 'C',
    });
    expect(parseReportPrefill({})).toEqual({ productName: '', ingredients: '' });
  });
});
