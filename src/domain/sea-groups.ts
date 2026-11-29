import type { SeaGroupId } from './types';

export interface SeaGroupInfo {
  emoji: string;
  /** Full name, for the detail sheet. */
  name: string;
  /** Short name, for the chips in the result row. */
  shortName: string;
  /** A plain-language explanation of how this group can be affected. */
  description: string;
}

/**
 * The order groups are shown in when several are affected by the same number of
 * ingredients. Fixed, so the result row never shuffles between renders.
 */
export const SEA_GROUP_ORDER: readonly SeaGroupId[] = [
  'coral',
  'fish',
  'algae',
  'shellfish',
  'urchin',
  'mammal',
  'people',
];

/**
 * Display text for each sea-life group, ported from the HTML prototype.
 * Placeholder content with no cited sources: educational wording, not verified fact.
 */
export const SEA_GROUPS: Record<SeaGroupId, SeaGroupInfo> = {
  coral: {
    emoji: '🪸',
    name: 'Corals and reefs',
    shortName: 'Corals',
    description:
      'Corals are slow-growing animals that build reefs. Some chemicals can trigger bleaching, damage coral DNA, and deform young coral larvae, so reefs recover more slowly from heat waves.',
  },
  fish: {
    emoji: '🐟',
    name: 'Fish',
    shortName: 'Fish',
    description:
      'Some ingredients are endocrine (hormone) disruptors in lab studies, which can affect reproduction and development of fish and their eggs.',
  },
  algae: {
    emoji: '🌿',
    name: 'Algae and plankton',
    shortName: 'Algae and plankton',
    description:
      'Tiny plants and plankton are the base of the ocean food web. Chemicals that slow their growth or photosynthesis can ripple up to everything that eats them.',
  },
  shellfish: {
    emoji: '🦪',
    name: 'Mussels, clams and oysters',
    shortName: 'Shellfish',
    description:
      'Filter feeders pull water through their bodies all day, so they can concentrate pollutants and show developmental problems in lab tests.',
  },
  urchin: {
    emoji: '🦐',
    name: 'Sea urchins and crustaceans',
    shortName: 'Urchins and crustaceans',
    description:
      'Embryos and larvae of urchins, shrimp and small crustaceans are very sensitive to chemicals and are often used to test water toxicity.',
  },
  mammal: {
    emoji: '🐬',
    name: 'Dolphins, turtles and the food chain',
    shortName: 'Dolphins and turtles',
    description:
      'Some chemicals build up in fatty tissue and move up the food chain. UV filters have been detected in tissues of marine animals, though long-term effects are still being studied.',
  },
  people: {
    emoji: '🏖️',
    name: 'Coastal communities',
    shortName: 'Coastal communities',
    description:
      'Healthy reefs protect shorelines from waves, feed fishing families and attract tourists. When reef animals suffer, people who depend on them do too.',
  },
};
