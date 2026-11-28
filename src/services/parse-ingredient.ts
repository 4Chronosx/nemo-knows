import type { Ingredient, SeaGroupId } from '@/domain/types';

const SEA_GROUPS: readonly SeaGroupId[] = [
  'coral',
  'fish',
  'algae',
  'shellfish',
  'urchin',
  'mammal',
  'people',
];

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/**
 * Checks an ingredient that came over the network before the app trusts it.
 * Returns null when it isn't usable.
 */
export function parseIngredient(input: unknown): Ingredient | null {
  if (typeof input !== 'object' || input === null) return null;
  const wire = input as Record<string, unknown>;

  const { kind, concern } = wire;
  if (kind !== 'active' && kind !== 'inactive') return null;
  if (concern !== 'high' && concern !== 'moderate' && concern !== 'low') return null;
  if (!isText(wire.id) || !isText(wire.name) || !isText(wire.purpose) || !isText(wire.note)) {
    return null;
  }
  if (!Array.isArray(wire.seaGroups) || !Array.isArray(wire.aliases)) return null;

  return {
    id: wire.id,
    name: wire.name,
    aliases: wire.aliases.filter(isText),
    kind,
    purpose: wire.purpose,
    concern,
    seaGroups: SEA_GROUPS.filter((group) => (wire.seaGroups as unknown[]).includes(group)),
    note: wire.note,
    estimated: wire.estimated === true,
  };
}
