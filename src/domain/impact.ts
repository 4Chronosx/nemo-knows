import { SEA_GROUP_ORDER } from './sea-groups';
import type { RatedIngredient, SeaGroupId } from './types';

/** A sea-life group and the rated ingredients that may affect it. */
export interface ImpactGroup {
  id: SeaGroupId;
  /** In the order they were given, which is most concerning first. */
  ingredients: RatedIngredient[];
}

/**
 * Which sea life the ingredients of a product may affect.
 *
 * Only the ingredients it is given count, so pass the rated ones: a name that is
 * still being looked up, or could not be rated, has no business in here.
 *
 * Low-concern ingredients are left out. Some of them list groups too (zinc oxide can
 * still stress some algae), but flagging them would put "Algae 1" next to a product
 * the score calls good. Their notes are in the full ingredient list.
 *
 * Groups come back sorted by how many ingredients affect them, most first. Equal
 * counts keep the fixed order of SEA_GROUP_ORDER, so the result is the same every time.
 */
export function groupImpact(rated: readonly RatedIngredient[]): ImpactGroup[] {
  const byGroup = new Map<SeaGroupId, RatedIngredient[]>();
  for (const entry of rated) {
    if (entry.ingredient.concern === 'low') continue;
    for (const id of new Set(entry.ingredient.seaGroups)) {
      const list = byGroup.get(id);
      if (list) list.push(entry);
      else byGroup.set(id, [entry]);
    }
  }

  // The order index breaks ties explicitly, so the result never depends on the engine's sort.
  return SEA_GROUP_ORDER.flatMap((id, order) => {
    const ingredients = byGroup.get(id);
    return ingredients ? [{ id, ingredients, order }] : [];
  })
    .sort((a, b) => b.ingredients.length - a.ingredients.length || a.order - b.order)
    .map(({ id, ingredients }) => ({ id, ingredients }));
}
