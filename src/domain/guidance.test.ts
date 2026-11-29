import { analyzeLabel } from './analyze';
import { guidanceFor } from './guidance';
import { INGREDIENTS } from './ingredients-db';
import type { Ingredient, RatedIngredient } from './types';

const tipsFor = (label: string) => guidanceFor(analyzeLabel(label).rated);

const asRated = (ingredient: Ingredient, position = 0): RatedIngredient => ({
  ingredient,
  kind: ingredient.kind,
  position,
});

/** Brand names that must never appear in a tip. */
const BRANDS = [
  'neutrogena',
  'banana boat',
  'coppertone',
  'hawaiian tropic',
  'sun bum',
  'blue lizard',
  'thinksport',
  'badger',
  'raw elements',
  'stream2sea',
  'aveeno',
  'nivea',
  'dove',
  'cerave',
  'la roche',
];

describe('guidanceFor', () => {
  describe('rules', () => {
    it.each(['Oxybenzone', 'Octinoxate', 'Octocrylene', 'Homosalate', 'Octisalate', 'Avobenzone'])(
      'points away from the chemical UV filter %s toward mineral filters',
      (filter) => {
        const tips = tipsFor(`${filter}, Water`);
        expect(tips).toHaveLength(1);
        expect(tips[0]).toMatch(/mineral/i);
        expect(tips[0]).toMatch(/zinc oxide/i);
      },
    );

    it('gives one mineral-filter tip however many chemical filters there are', () => {
      const tips = tipsFor('Oxybenzone 6%, Octinoxate 7.5%, Octocrylene 4%, Avobenzone 3%');
      expect(tips).toHaveLength(1);
    });

    it('warns off antibacterial agents', () => {
      expect(tipsFor('Water, Triclosan')).toEqual([expect.stringMatching(/antibacterial/i)]);
    });

    it('warns off microbeads', () => {
      expect(tipsFor('Water, Polyethylene')).toEqual([expect.stringMatching(/microbead/i)]);
    });

    it('suggests fragrance-free when there is fragrance', () => {
      expect(tipsFor('Water, Parfum')).toEqual([expect.stringMatching(/fragrance-free/i)]);
    });

    it('gives the tips in a fixed priority order, not label order', () => {
      const tips = tipsFor('Water, Fragrance, Polyethylene, Triclosan');
      expect(tips).toEqual([
        expect.stringMatching(/antibacterial/i),
        expect.stringMatching(/microbead/i),
        expect.stringMatching(/fragrance-free/i),
      ]);
    });

    it('does not depend on percentages or position', () => {
      expect(tipsFor('Water, Glycerin, Tocopherol, Dimethicone, Triclosan 0.1%')).toEqual(
        tipsFor('Triclosan, Water'),
      );
    });
  });

  describe('when there is nothing of concern', () => {
    it('gives a single positive message', () => {
      const tips = tipsFor('Zinc Oxide 20%, Water, Glycerin, Tocopherol');
      expect(tips).toHaveLength(1);
      expect(tips[0]).toMatch(/nothing here worries me/i);
    });

    it('does not tell the reader to avoid anything', () => {
      const [tip] = tipsFor('Zinc Oxide, Water');
      expect(tip).not.toMatch(/avoid|skip|choose/i);
    });
  });

  describe('when ingredients are of moderate concern but match no rule', () => {
    it('falls back to one neutral tip instead of a false all-clear', () => {
      const tips = tipsFor('Water, BHT');
      expect(tips).toHaveLength(1);
      expect(tips[0]).toMatch(/flagged/i);
      expect(tips[0]).not.toMatch(/nothing here worries me/i);
    });

    it('uses the fallback for looked-up ingredients, which no rule knows', () => {
      const looked: Ingredient = {
        id: 'some-looked-up-id',
        name: 'Something New',
        aliases: [],
        kind: 'inactive',
        purpose: 'Looked up',
        concern: 'moderate',
        seaGroups: [],
        note: 'A best guess.',
        estimated: true,
      };
      expect(guidanceFor([asRated(looked)])).toEqual([expect.stringMatching(/flagged/i)]);
    });

    it('is not used when a rule already gave advice', () => {
      const tips = tipsFor('Water, BHT, Triclosan');
      expect(tips).toEqual([expect.stringMatching(/antibacterial/i)]);
    });
  });

  it('gives no tips when nothing was recognised', () => {
    expect(guidanceFor([])).toEqual([]);
    expect(tipsFor('Hyaluronic Acid')).toEqual([]);
  });

  describe('never names a brand', () => {
    const everyTip = new Set<string>();
    INGREDIENTS.forEach((ingredient) => {
      guidanceFor([asRated(ingredient)]).forEach((tip) => everyTip.add(tip));
    });
    guidanceFor(INGREDIENTS.map((ingredient, i) => asRated(ingredient, i))).forEach((tip) =>
      everyTip.add(tip),
    );

    it('has tips to check', () => {
      expect(everyTip.size).toBeGreaterThan(3);
    });

    it.each([...everyTip])('%s', (tip) => {
      for (const brand of BRANDS) expect(tip.toLowerCase()).not.toContain(brand);
    });
  });
});
