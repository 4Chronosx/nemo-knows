import { INGREDIENTS } from './ingredients-db';
import { matchIngredient } from './matcher';
import type { Ingredient } from './types';

const idOf = (name: string) => matchIngredient(name)?.id;

describe('matchIngredient', () => {
  it('matches a primary name case-insensitively', () => {
    expect(idOf('Oxybenzone')).toBe('oxybenzone');
    expect(idOf('OXYBENZONE')).toBe('oxybenzone');
  });

  describe('aliases', () => {
    it('matches INCI aliases', () => {
      expect(idOf('Benzophenone-3')).toBe('oxybenzone');
      expect(idOf('Ethylhexyl Methoxycinnamate')).toBe('octinoxate');
      expect(idOf('Butylated Hydroxytoluene')).toBe('bht');
      expect(idOf('Parfum')).toBe('fragrance');
    });

    it('matches a longer alias inside a longer name', () => {
      expect(idOf('Methylparaben')).toBe('paraben');
      expect(idOf('Propylparaben')).toBe('paraben');
      expect(idOf('Aloe Barbadensis Leaf Juice')).toBe('aloe');
      expect(idOf('Caprylic/Capric Triglyceride')).toBe('triglyceride');
      expect(idOf('Sodium Laureth Sulfate')).toBe('sls');
    });
  });

  describe('short aliases need word boundaries', () => {
    it('matches a short alias as a whole word', () => {
      expect(idOf('SLS')).toBe('sls');
      expect(idOf('BHT')).toBe('bht');
      expect(idOf('EDTA')).toBe('edta');
      expect(idOf('BP-3')).toBe('oxybenzone');
      expect(idOf('Aqua')).toBe('water');
    });

    it('matches a short alias next to punctuation or spaces', () => {
      expect(idOf('Disodium EDTA')).toBe('edta');
      expect(idOf('(BHT)')).toBe('bht');
    });

    it('does not match a short alias buried inside another word', () => {
      expect(matchIngredient('Classless Blend')).toBeUndefined(); // "sles" inside "classless"
      expect(matchIngredient('Abhtc')).toBeUndefined(); // "bht" inside a word
      expect(matchIngredient('Sheabutter Blend')).toBeUndefined();
      expect(matchIngredient('Aloeverde Mix')).toBeUndefined();
    });
  });

  describe('exclusions', () => {
    it('matches polyethylene microbeads', () => {
      expect(idOf('Polyethylene')).toBe('microplastic');
      expect(idOf('Nylon-12')).toBe('microplastic');
    });

    it('does not match polyethylene glycol', () => {
      expect(matchIngredient('Polyethylene Glycol')).toBeUndefined();
      expect(matchIngredient('PEG-8 polyethylene glycol')).toBeUndefined();
    });
  });

  describe('unknown names', () => {
    it('returns undefined for names not in the database', () => {
      expect(matchIngredient('Hyaluronic Acid')).toBeUndefined();
      expect(matchIngredient('Niacinamide')).toBeUndefined();
    });

    it('returns undefined for an empty name', () => {
      expect(matchIngredient('')).toBeUndefined();
      expect(matchIngredient('   ')).toBeUndefined();
    });
  });

  describe('custom database', () => {
    const entry = (over: Partial<Ingredient>): Ingredient => ({
      id: 'x',
      name: 'X',
      aliases: ['x-alias'],
      kind: 'inactive',
      purpose: '',
      concern: 'low',
      seaGroups: [],
      note: '',
      ...over,
    });

    it('returns the first matching entry', () => {
      const db = [
        entry({ id: 'first', aliases: ['shared'] }),
        entry({ id: 'second', aliases: ['shared'] }),
      ];
      expect(matchIngredient('Shared', db)?.id).toBe('first');
    });

    it('treats regex characters in long aliases literally', () => {
      const db = [entry({ id: 'plus', aliases: ['c++ compound'] })];
      expect(matchIngredient('c++ compound', db)?.id).toBe('plus');
      expect(matchIngredient('cc compound', db)).toBeUndefined();
    });

    it('treats regex characters in short aliases literally', () => {
      const db = [entry({ id: 'dot', aliases: ['a.b'] })];
      expect(matchIngredient('axb', db)).toBeUndefined();
      expect(matchIngredient('a.b', db)?.id).toBe('dot');
    });
  });

  // The PRD says "24 prototype ingredients" but the prototype actually defines 25.
  it('seed database has every prototype entry, with unique ids', () => {
    expect(INGREDIENTS).toHaveLength(25);
    expect(new Set(INGREDIENTS.map((i) => i.id)).size).toBe(25);
  });
});
