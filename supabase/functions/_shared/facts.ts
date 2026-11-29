import type { SeaGroupId } from './sea-groups.ts';

/** A regulation-list entry that applies to an ingredient. */
export interface RegulationHit {
  /** Where the restriction applies, e.g. "Hawaii". */
  region: string;
  /** What is restricted, in plain words. */
  summary: string;
  /** The sea life the restriction is meant to protect. */
  seaGroups?: SeaGroupId[];
}

/**
 * What the fact retriever learned about one ingredient. Every field is optional
 * because any source can be missing or fail; `sources` names only the sources
 * that actually contributed.
 */
export interface FactSheet {
  /** Official (INCI) name when a source gave one. */
  officialName?: string;
  /** Cosmetic functions, e.g. "UV FILTER". */
  cosmeticFunctions?: string[];
  /** Acute aquatic results (LC50 / EC50) found for the chemical. */
  aquaticToxicity?: {
    /** Lowest result in mg/L. */
    lowestMgPerL: number;
    /** Median result in mg/L, for when the rating rule prefers it to the lowest. */
    medianMgPerL?: number;
    /** How many results the numbers above come from. */
    results?: number;
    endpoint?: string;
    group?: string;
  };
  regulations?: RegulationHit[];
  /**
   * The sea-life groups the ingredient is known to affect: the groups its toxicity results
   * are sensitive in, plus the groups a regulation protects. Set by code from data, never
   * by the model.
   */
  seaGroups?: SeaGroupId[];
  sources: string[];
}
