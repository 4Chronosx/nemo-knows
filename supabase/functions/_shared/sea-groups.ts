import type { SEA_GROUP_IDS } from './estimate.ts';

export type SeaGroupId = (typeof SEA_GROUP_IDS)[number];

/** An organism's taxonomy, as the ECOTOX columns of the same names give it. */
export interface Taxon {
  /** Not needed by the rules today (the phylum identifies every group we map), but kept so a row can be passed whole. */
  kingdom: string;
  phylum: string;
  subphylum: string;
  superclass: string;
  class: string;
}

// The groups follow the product's own wording: "urchin" is "Sea urchins and crustaceans",
// "shellfish" is "Mussels, clams and oysters", "algae" is "Algae and plankton", and "mammal"
// is "Dolphins, turtles and the food chain". "people" (coastal communities) is not an
// organism, so no taxonomy maps to it.
const ALGAE_PHYLA = new Set([
  'chlorophyta',
  'rhodophycota',
  'cryptophycophyta',
  'prasinophyta',
  'charophyta',
  'euglenophycota',
  'bacillariophyta',
  'haptophyta',
  'pyrrophycophyta',
  'phaeophyta',
  'chrysophycota',
  'xanthophycota',
  'cyanophycota',
]);
const FISH_SUPERCLASSES = new Set(['osteichthyes', 'agnatha', 'chondrichthyes']);
const FISH_CLASSES = new Set([
  'actinopterygii',
  'cephalaspidomorphi',
  'myxini',
  'chondrichthyes',
  'elasmobranchii',
  'holocephali',
  'sarcopterygii',
]);

const normal = (text: string): string => text.trim().toLowerCase();

/**
 * The app's sea-life group an organism belongs to, or null when it is not one of them
 * (insects, amphibians, freshwater plants, worms and so on have no group).
 */
export function seaGroupOf(taxon: Taxon): SeaGroupId | null {
  const phylum = normal(taxon.phylum);
  const subphylum = normal(taxon.subphylum);
  const superclass = normal(taxon.superclass);
  const className = normal(taxon.class);

  if (ALGAE_PHYLA.has(phylum)) return 'algae';

  switch (phylum) {
    case 'chordata':
      if (FISH_SUPERCLASSES.has(superclass) || FISH_CLASSES.has(className)) return 'fish';
      if (className === 'reptilia' || className === 'mammalia') return 'mammal';
      return null;
    case 'cnidaria':
      return className === 'anthozoa' ? 'coral' : null;
    case 'echinodermata':
      return 'urchin';
    case 'arthropoda':
      return subphylum === 'crustacea' ? 'urchin' : null;
    case 'mollusca':
      return 'shellfish';
    default:
      return null;
  }
}
