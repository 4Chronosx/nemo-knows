import { analyzeLabel } from './analyze';
import {
  cleanGuardKeys,
  guardKey,
  guardMatches,
  ingredientIsGuarded,
  nameIsGuarded,
  REEF_BAN_BASICS,
  toggleGuardKey,
} from './guard';
import { INGREDIENTS } from './ingredients-db';
import { lookupKey } from './lookup-key';
import { matchIngredient } from './matcher';

const keyOf = (id: string) => {
  const ingredient = INGREDIENTS.find((entry) => entry.id === id);
  if (!ingredient) throw new Error(`no seed ingredient ${id}`);
  return guardKey(ingredient);
};
const OXYBENZONE = keyOf('oxybenzone');

describe('guardKey', () => {
  it('is the lookup key of the ingredient name', () => {
    expect(guardKey(INGREDIENTS[0])).toBe(lookupKey(INGREDIENTS[0].name));
    expect(OXYBENZONE).toBe('oxybenzone');
  });

  it('is unique for each of the seed ingredients', () => {
    const keys = INGREDIENTS.map(guardKey);
    expect(new Set(keys).size).toBe(INGREDIENTS.length);
  });

  it.each(INGREDIENTS)('finds $name again when its key is read like a label name', (ingredient) => {
    expect(matchIngredient(guardKey(ingredient))?.id).toBe(ingredient.id);
  });
});

describe('REEF_BAN_BASICS', () => {
  it('is exactly oxybenzone and octinoxate', () => {
    expect([...REEF_BAN_BASICS].sort()).toEqual(['octinoxate', 'oxybenzone']);
  });
});

describe('toggleGuardKey', () => {
  it('adds a key that is not there and removes one that is', () => {
    expect(toggleGuardKey([], 'oxybenzone')).toEqual(['oxybenzone']);
    expect(toggleGuardKey(['oxybenzone', 'triclosan'], 'oxybenzone')).toEqual(['triclosan']);
  });

  it('does not change the list it is given', () => {
    const keys = ['triclosan'];
    toggleGuardKey(keys, 'oxybenzone');
    expect(keys).toEqual(['triclosan']);
  });
});

describe('cleanGuardKeys', () => {
  it('turns entries into lookup keys, drops blanks and repeats, and keeps order', () => {
    expect(
      cleanGuardKeys(['  Oxybenzone ', 'oxybenzone', '', '   ', 'Sodium  Lauryl Sulfate']),
    ).toEqual(['oxybenzone', 'sodium lauryl sulfate']);
  });

  it('ignores anything that is not text', () => {
    expect(cleanGuardKeys(['triclosan', 4, null, { a: 1 }])).toEqual(['triclosan']);
  });
});

describe('nameIsGuarded', () => {
  const guard = [OXYBENZONE];

  it('matches the name itself, in any case', () => {
    expect(nameIsGuarded('Oxybenzone', guard)).toBe(true);
    expect(nameIsGuarded('OXYBENZONE', guard)).toBe(true);
    expect(nameIsGuarded('  oxybenzone  ', guard)).toBe(true);
  });

  it('matches an alias of the guarded ingredient', () => {
    expect(nameIsGuarded('Benzophenone-3', guard)).toBe(true);
    expect(nameIsGuarded('BP-3', guard)).toBe(true);
  });

  it('matches a punctuation or spacing variant', () => {
    expect(nameIsGuarded('Benzophenone 3', guard)).toBe(true);
    expect(nameIsGuarded('benzophenone3', guard)).toBe(true);
    expect(nameIsGuarded('Oxy-benzone', guard)).toBe(true);
    expect(nameIsGuarded('BP 3', guard)).toBe(true);
  });

  it('matches a label phrase that holds the name, like a percentage', () => {
    expect(nameIsGuarded('Oxybenzone 6%', guard)).toBe(true);
    expect(nameIsGuarded('Benzophenone-3 (6%)', guard)).toBe(true);
  });

  it('does not match a different ingredient', () => {
    expect(nameIsGuarded('Octinoxate', guard)).toBe(false);
    expect(nameIsGuarded('Zinc oxide', guard)).toBe(false);
    expect(nameIsGuarded('', guard)).toBe(false);
  });

  it('matches nothing when the guard list is empty', () => {
    expect(nameIsGuarded('Oxybenzone', [])).toBe(false);
  });

  it('matches every name of an ingredient with several', () => {
    const fragrance = [keyOf('fragrance')];
    expect(nameIsGuarded('Parfum', fragrance)).toBe(true);
    expect(nameIsGuarded('Fragrance', fragrance)).toBe(true);
  });

  it('matches a free-text entry the database does not know, ignoring case and punctuation', () => {
    const custom = [lookupKey('Sodium Hyaluronate')];
    expect(nameIsGuarded('sodium hyaluronate', custom)).toBe(true);
    expect(nameIsGuarded('Sodium-Hyaluronate', custom)).toBe(true);
    expect(nameIsGuarded('Sodium chloride', custom)).toBe(false);
  });

  it('does not let one seed entry catch another seed ingredient', () => {
    for (const guarded of INGREDIENTS) {
      for (const other of INGREDIENTS) {
        if (other.id === guarded.id) continue;
        expect(ingredientIsGuarded(other, [guardKey(guarded)])).toBe(false);
      }
    }
  });
});

describe('guardMatches', () => {
  it('lists the guarded ingredients on a label, whatever name the label used', () => {
    const analysis = analyzeLabel('Water, Benzophenone-3 6%, Glycerin, ETHYLHEXYL METHOXYCINNAMATE');
    const matches = guardMatches(analysis.rated, REEF_BAN_BASICS);
    expect(matches.map((match) => match.id).sort()).toEqual(['octinoxate', 'oxybenzone']);
  });

  it('is empty when nothing on the label is guarded', () => {
    const analysis = analyzeLabel('Water, Glycerin, Zinc Oxide');
    expect(guardMatches(analysis.rated, REEF_BAN_BASICS)).toEqual([]);
  });

  it('is empty when the guard list is empty', () => {
    const analysis = analyzeLabel('Oxybenzone, Octinoxate');
    expect(guardMatches(analysis.rated, [])).toEqual([]);
  });

  it('leaves the analysis, and so the score, verdict and tier, untouched', () => {
    const analysis = analyzeLabel('Water, Oxybenzone, Octinoxate, Glycerin');
    const snapshot = JSON.stringify(analysis);
    guardMatches(analysis.rated, REEF_BAN_BASICS);
    expect(JSON.stringify(analysis)).toBe(snapshot);
  });
});
