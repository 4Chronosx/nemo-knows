import { INGREDIENTS } from './ingredients-db';
import {
  GALLERY_IDS,
  galleryEntries,
  galleryEntry,
  isGalleryId,
  threatsFor,
} from './sea-life-gallery';
import { SEA_GROUP_ORDER, SEA_GROUPS } from './sea-groups';
import type { Concern, Ingredient, SeaGroupId } from './types';

function ingredient(id: string, concern: Concern, seaGroups: SeaGroupId[]): Ingredient {
  return { id, name: id, aliases: [], kind: 'inactive', purpose: '', concern, seaGroups, note: '' };
}

const ids = (list: readonly Ingredient[]) => list.map((i) => i.id);

describe('threatsFor', () => {
  const db = [
    ingredient('a-fish', 'low', ['fish']),
    ingredient('b-coral', 'moderate', ['coral']),
    ingredient('c-both', 'high', ['coral', 'fish']),
    ingredient('d-algae', 'high', ['algae']),
    ingredient('e-none', 'high', []),
  ];

  it('lists the ingredients that affect a group', () => {
    expect(ids(threatsFor('algae', db))).toEqual(['d-algae']);
  });

  it('puts the most concerning first, keeping database order among equals', () => {
    expect(ids(threatsFor('fish', db))).toEqual(['c-both', 'a-fish']);
    expect(ids(threatsFor('coral', db))).toEqual(['c-both', 'b-coral']);
  });

  it('leaves out ingredients that affect no sea life', () => {
    for (const id of GALLERY_IDS) expect(ids(threatsFor(id, db))).not.toContain('e-none');
  });

  it('is empty for a group nothing affects', () => {
    expect(threatsFor('people', db)).toEqual([]);
  });

  describe('for clownfish', () => {
    it('is the union of the coral and fish ingredients', () => {
      expect(ids(threatsFor('clownfish', db)).sort()).toEqual(['a-fish', 'b-coral', 'c-both']);
    });

    it('lists an ingredient that affects both only once', () => {
      const result = ids(threatsFor('clownfish', db));
      expect(result.filter((id) => id === 'c-both')).toHaveLength(1);
    });

    it('is ordered by concern', () => {
      expect(ids(threatsFor('clownfish', db))).toEqual(['c-both', 'b-coral', 'a-fish']);
    });

    it('matches coral plus fish on the real database, with no duplicates', () => {
      const coral = ids(threatsFor('coral'));
      const fish = ids(threatsFor('fish'));
      const clown = ids(threatsFor('clownfish'));
      expect(new Set(clown).size).toBe(clown.length);
      expect([...clown].sort()).toEqual([...new Set([...coral, ...fish])].sort());
      expect(clown.length).toBeLessThan(coral.length + fish.length);
    });
  });
});

describe('the gallery', () => {
  it('has the 7 existing groups plus clownfish, clownfish first', () => {
    expect(GALLERY_IDS).toEqual(['clownfish', ...SEA_GROUP_ORDER]);
    expect(galleryEntries().map((e) => e.id)).toEqual([...GALLERY_IDS]);
  });

  it('gives every entry a name, description, fun fact and the threats from the database', () => {
    for (const entry of galleryEntries()) {
      expect(entry.emoji).not.toBe('');
      expect(entry.name).not.toBe('');
      expect(entry.description).not.toBe('');
      expect(entry.funFact).not.toBe('');
      expect(entry.threats).toEqual(threatsFor(entry.id, INGREDIENTS));
    }
  });

  it('reuses the existing group copy', () => {
    for (const id of SEA_GROUP_ORDER) {
      const { name, description } = galleryEntry(id);
      expect(name).toBe(SEA_GROUPS[id].name);
      expect(description).toBe(SEA_GROUPS[id].description);
    }
  });

  it('names clownfish and anemones', () => {
    expect(galleryEntry('clownfish').name).toBe('Clownfish and anemones');
  });

  it('has eight different fun facts', () => {
    expect(new Set(galleryEntries().map((e) => e.funFact)).size).toBe(8);
  });
});

describe('isGalleryId', () => {
  it('accepts the gallery ids', () => {
    expect(GALLERY_IDS.every(isGalleryId)).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isGalleryId('dolphin')).toBe(false);
    expect(isGalleryId(undefined)).toBe(false);
    expect(isGalleryId('toString')).toBe(false);
  });
});
