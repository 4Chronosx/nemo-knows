export type Concern = 'high' | 'moderate' | 'low';

export type IngredientKind = 'active' | 'inactive';

export type SeaGroupId =
  | 'coral'
  | 'fish'
  | 'algae'
  | 'shellfish'
  | 'urchin'
  | 'mammal'
  | 'people';

/** One entry in the on-device ingredient database. */
export interface Ingredient {
  id: string;
  name: string;
  /** Lowercase aliases. Aliases of 4 characters or fewer match whole words only. */
  aliases: string[];
  /** Lowercase fragments that veto a match, e.g. "glycol" for polyethylene. */
  excludes?: string[];
  kind: IngredientKind;
  purpose: string;
  concern: Concern;
  seaGroups: SeaGroupId[];
  note: string;
}

/** One ingredient name read from a label, before matching. */
export interface ParsedIngredient {
  name: string;
  /** Set when the label says "Active ingredients:" / "Inactive ingredients:". */
  kind?: IngredientKind;
  /** Stated percentage, e.g. 6 for "Oxybenzone 6%". */
  percent?: number;
}

export interface RatedIngredient {
  ingredient: Ingredient;
  kind: IngredientKind;
  percent?: number;
}

export type Tier = 'good' | 'worried' | 'upset';

export interface ScoreResult {
  /** 0-100, or null when no ingredient was recognised. */
  score: number | null;
  tier: Tier | null;
  verdict: string;
  counts: Record<Concern, number>;
}

export interface Analysis extends ScoreResult {
  productName?: string;
  /** Recognised ingredients, most concerning first. */
  rated: RatedIngredient[];
  /** Names that did not match anything in the database. */
  unknown: string[];
  /** True when the text held no ingredient names at all. */
  isEmpty: boolean;
}
