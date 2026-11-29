import { analyzeLabel } from './analyze';
import { featuredIngredients, filterByKind } from './featured';
import type { Concern, RatedIngredient } from './types';

function rated(...concerns: Concern[]): RatedIngredient[] {
  return concerns.map((concern, i) => ({
    kind: 'inactive',
    position: i,
    ingredient: {
      id: `i${i}`,
      name: `Ingredient ${i}`,
      aliases: [],
      kind: 'inactive',
      purpose: '',
      concern,
      seaGroups: [],
      note: '',
    },
  }));
}

const ids = (items: RatedIngredient[]) => items.map((r) => r.ingredient.id);

describe('featuredIngredients', () => {
  it('shows the high-concern ingredients, in the order given', () => {
    const result = featuredIngredients(rated('high', 'high', 'moderate', 'low'));
    expect(result.mode).toBe('concern');
    expect(ids(result.items)).toEqual(['i0', 'i1']);
  });

  it('leaves moderate and low ingredients out when there are high ones', () => {
    const result = featuredIngredients(rated('moderate', 'high', 'low'));
    expect(ids(result.items)).toEqual(['i1']);
  });

  it('shows at most five high-concern ingredients', () => {
    const result = featuredIngredients(rated(...Array<Concern>(8).fill('high')));
    expect(result.mode).toBe('concern');
    expect(ids(result.items)).toEqual(['i0', 'i1', 'i2', 'i3', 'i4']);
  });

  describe('when nothing is high concern', () => {
    it('shows the top moderate ingredients as worth a look', () => {
      const result = featuredIngredients(rated('moderate', 'low', 'moderate'));
      expect(result.mode).toBe('worth-a-look');
      expect(ids(result.items)).toEqual(['i0', 'i2']);
    });

    it('shows at most three', () => {
      const result = featuredIngredients(rated(...Array<Concern>(6).fill('moderate')));
      expect(ids(result.items)).toEqual(['i0', 'i1', 'i2']);
    });

    it('keeps label order among them', () => {
      const result = analyzeLabel('Water, Octocrylene, Homosalate, Octisalate, Avobenzone');
      expect(featuredIngredients(result.rated).items.map((r) => r.ingredient.id)).toEqual([
        'octocrylene',
        'homosalate',
        'octisalate',
      ]);
    });
  });

  describe('when there is nothing of concern', () => {
    it('is empty, so the screen can say so', () => {
      expect(featuredIngredients(rated('low', 'low'))).toEqual({ items: [], mode: 'none' });
    });

    it('is empty for no ingredients at all', () => {
      expect(featuredIngredients([])).toEqual({ items: [], mode: 'none' });
    });
  });

  it('works on a real label', () => {
    const result = featuredIngredients(
      analyzeLabel('Water, Fragrance, Triclosan, Glycerin, Polyethylene').rated,
    );
    expect(result.mode).toBe('concern');
    expect(ids(result.items).sort()).toEqual(['microplastic', 'triclosan']);
  });
});

describe('filterByKind', () => {
  const label = 'Active ingredients: Zinc Oxide 20%. Inactive ingredients: Water, Glycerin';
  const items = analyzeLabel(label).rated;

  it('keeps everything for "all"', () => {
    expect(filterByKind(items, 'all')).toHaveLength(3);
  });

  it('keeps only active ingredients for "active"', () => {
    expect(ids(filterByKind(items, 'active'))).toEqual(['zinc']);
  });

  it('keeps only inactive ingredients for "inactive"', () => {
    expect(ids(filterByKind(items, 'inactive')).sort()).toEqual(['glycerin', 'water']);
  });

  it('splits the whole list between active and inactive', () => {
    const active = filterByKind(items, 'active').length;
    const inactive = filterByKind(items, 'inactive').length;
    expect(active + inactive).toBe(items.length);
  });

  it('follows the label’s own sections over the database tag', () => {
    const flipped = analyzeLabel('Active ingredients: Water. Inactive ingredients: Zinc Oxide').rated;
    expect(ids(filterByKind(flipped, 'active'))).toEqual(['water']);
    expect(ids(filterByKind(flipped, 'inactive'))).toEqual(['zinc']);
  });

  it('does not change the order', () => {
    expect(ids(filterByKind(items, 'all'))).toEqual(ids(items));
  });
});
