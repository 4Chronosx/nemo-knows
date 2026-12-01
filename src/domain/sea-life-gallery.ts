import { INGREDIENTS } from './ingredients-db';
import { SEA_GROUP_ORDER, SEA_GROUPS } from './sea-groups';
import type { Concern, Ingredient, SeaGroupId } from './types';

/**
 * Clownfish and anemones are Nemo's own home. They are in the gallery only: they are not a
 * SeaGroupId, because that type is shared with the edge function and the stored sea_groups
 * column. Their threats are worked out from the coral and fish groups instead.
 */
export type GalleryId = 'clownfish' | SeaGroupId;

/** Clownfish first, so the mascot's story leads, then the groups in their usual order. */
export const GALLERY_IDS: readonly GalleryId[] = ['clownfish', ...SEA_GROUP_ORDER];

export interface GalleryEntry {
  id: GalleryId;
  emoji: string;
  name: string;
  description: string;
  funFact: string;
  /** The ingredients that can threaten it, most concerning first. */
  threats: Ingredient[];
}

const CLOWNFISH = {
  emoji: '🐠',
  name: 'Clownfish and anemones',
  description:
    'Clownfish live in sea anemones and defend them from intruders, while the anemone’s stinging tentacles shelter the fish. They protect each other’s home. When reefs get stressed and bleach, clownfish can lose that home.',
};

/**
 * One fun fact per gallery entry, ported from the HTML prototype.
 * Placeholder content with no cited sources: educational wording, not verified fact.
 */
const FUN_FACTS: Record<GalleryId, string> = {
  clownfish: 'Clownfish are born male, and the biggest fish in the group becomes the female.',
  coral:
    'Reefs cover less than 1% of the ocean floor but shelter about a quarter of marine species.',
  fish: 'Fish eggs and larvae are much more sensitive to chemicals than adults.',
  algae: 'Tiny ocean algae make a big share of the oxygen we breathe.',
  shellfish: 'A single oyster can filter many liters of water every hour.',
  urchin: 'Sea urchin larvae are used in labs to test how toxic water is.',
  mammal:
    'Turtles and dolphins live long lives, so chemicals can build up in their bodies over years.',
  people: 'Healthy reefs absorb a large share of wave energy and protect shorelines.',
};

/** The sea-life groups whose ingredients a gallery entry draws on. */
const THREAT_GROUPS: Record<GalleryId, readonly SeaGroupId[]> = {
  clownfish: ['coral', 'fish'],
  coral: ['coral'],
  fish: ['fish'],
  algae: ['algae'],
  shellfish: ['shellfish'],
  urchin: ['urchin'],
  mammal: ['mammal'],
  people: ['people'],
};

const CONCERN_RANK: Record<Concern, number> = { high: 0, moderate: 1, low: 2 };

export function isGalleryId(value: unknown): value is GalleryId {
  return typeof value === 'string' && (GALLERY_IDS as readonly string[]).includes(value);
}

/**
 * The ingredients that can threaten a gallery entry, most concerning first. Equal concern
 * keeps the database order, so the list is the same every time.
 *
 * Every ingredient that lists the group counts, whatever its concern: each one is shown with
 * its concern level, so a low-concern one reads as low. Clownfish take the union of coral and
 * fish, with an ingredient that affects both listed once.
 */
export function threatsFor(id: GalleryId, ingredients: readonly Ingredient[] = INGREDIENTS): Ingredient[] {
  const groups = THREAT_GROUPS[id];
  return ingredients
    .filter((ingredient) => ingredient.seaGroups.some((group) => groups.includes(group)))
    .map((ingredient, order) => ({ ingredient, order }))
    .sort(
      (a, b) =>
        CONCERN_RANK[a.ingredient.concern] - CONCERN_RANK[b.ingredient.concern] || a.order - b.order,
    )
    .map(({ ingredient }) => ingredient);
}

export function galleryEntry(id: GalleryId): GalleryEntry {
  const { emoji, name, description } = id === 'clownfish' ? CLOWNFISH : SEA_GROUPS[id];
  return { id, emoji, name, description, funFact: FUN_FACTS[id], threats: threatsFor(id) };
}

export function galleryEntries(): GalleryEntry[] {
  return GALLERY_IDS.map(galleryEntry);
}
