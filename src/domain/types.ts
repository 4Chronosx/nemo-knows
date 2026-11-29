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
  /** True for a best-guess rating from the backend; shown as "limited data". */
  estimated?: boolean;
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
  /** 0-based place on the label. Unrecognised names still take up a place. */
  position: number;
  percent?: number;
}

export type Tier = 'good' | 'worried' | 'upset';

/** How much of the label the score is based on. */
export interface Coverage {
  rated: number;
  total: number;
  /** How many of the rated ingredients are best-guess estimates. */
  estimated: number;
}

export interface ScoreResult {
  /** 0-100, or null when no ingredient was recognised. */
  score: number | null;
  tier: Tier | null;
  verdict: string;
  counts: Record<Concern, number>;
  coverage: Coverage;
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
