import { parseIngredients } from './parser';

const names = (text: string) => parseIngredients(text).map((p) => p.name);

describe('parseIngredients', () => {
  it('splits on commas, semicolons, newlines and bullets', () => {
    expect(names('Water, Glycerin; Aloe\nShea • Jojoba · Tocopherol')).toEqual([
      'Water',
      'Glycerin',
      'Aloe',
      'Shea',
      'Jojoba',
      'Tocopherol',
    ]);
  });

  it('returns nothing for empty or whitespace-only input', () => {
    expect(parseIngredients('')).toEqual([]);
    expect(parseIngredients('   \n , ; ')).toEqual([]);
  });

  it('returns nothing when the text is only a header', () => {
    expect(parseIngredients('Ingredients:')).toEqual([]);
    expect(parseIngredients('Active ingredients:')).toEqual([]);
  });

  describe('headers', () => {
    it('strips an "Ingredients:" header without tagging', () => {
      expect(parseIngredients('Ingredients: Water, Glycerin')).toEqual([
        { name: 'Water' },
        { name: 'Glycerin' },
      ]);
    });

    it('tags ingredients as active or inactive from section headers', () => {
      const parsed = parseIngredients(
        'Active ingredients: Oxybenzone, Octinoxate. Inactive ingredients: Water, Glycerin',
      );
      expect(parsed).toEqual([
        { name: 'Oxybenzone', kind: 'active' },
        { name: 'Octinoxate', kind: 'active' },
        { name: 'Water', kind: 'inactive' },
        { name: 'Glycerin', kind: 'inactive' },
      ]);
    });

    it('accepts short headers like "Inactive:" and "Other ingredients:"', () => {
      expect(parseIngredients('Active: Zinc Oxide, Inactive: Water')).toEqual([
        { name: 'Zinc Oxide', kind: 'active' },
        { name: 'Water', kind: 'inactive' },
      ]);
      expect(parseIngredients('Other ingredients: Water')).toEqual([
        { name: 'Water', kind: 'inactive' },
      ]);
    });

    it('is case-insensitive about headers', () => {
      expect(parseIngredients('ACTIVE INGREDIENTS: Triclosan')).toEqual([
        { name: 'Triclosan', kind: 'active' },
      ]);
    });

    it('leaves ingredients untagged when there is no header', () => {
      expect(parseIngredients('Water, Glycerin')).toEqual([
        { name: 'Water' },
        { name: 'Glycerin' },
      ]);
    });
  });

  describe('amounts', () => {
    it('captures a stated percentage and removes it from the name', () => {
      expect(parseIngredients('Oxybenzone 6%, Octinoxate 7.5 %')).toEqual([
        { name: 'Oxybenzone', percent: 6 },
        { name: 'Octinoxate', percent: 7.5 },
      ]);
    });

    it('handles a percentage inside parentheses', () => {
      expect(parseIngredients('Zinc Oxide (20%)')).toEqual([
        { name: 'Zinc Oxide', percent: 20 },
      ]);
    });

    it('drops parentheticals that contain a number', () => {
      expect(names('Titanium Dioxide (CI 77891), Sodium Laureth Sulfate (2 EO)')).toEqual([
        'Titanium Dioxide',
        'Sodium Laureth Sulfate',
      ]);
    });

    it('keeps parentheticals without numbers', () => {
      expect(names('Aqua (Water)')).toEqual(['Aqua (Water)']);
    });

    it('does not split on commas inside parentheses', () => {
      expect(names('Aqua (Water, Eau), Glycerin')).toEqual(['Aqua (Water, Eau)', 'Glycerin']);
    });
  });

  describe('cleanup', () => {
    it('removes a trailing full stop and extra whitespace', () => {
      expect(names('  Water ,   Glycerin.  ')).toEqual(['Water', 'Glycerin']);
    });

    it('collapses duplicates case-insensitively, keeping the first', () => {
      expect(names('Water, water, WATER , Glycerin, Water')).toEqual(['Water', 'Glycerin']);
    });

    it('ignores single-character fragments', () => {
      expect(names('Water, ., x, Glycerin')).toEqual(['Water', 'Glycerin']);
    });
  });
});
