import { lookupKey } from '../src/domain/lookup-key';
import type { Ingredient } from '../src/domain/types';

const str = (value: string) => `'${value.replace(/'/g, "''")}'`;
const arr = (values: readonly string[]) => `array[${values.map(str).join(', ')}]::text[]`;

/** SQL that loads the on-device seed ingredients into public.ingredients. */
export function buildSeedSql(ingredients: readonly Ingredient[]): string {
  const rows = ingredients.map((i) =>
    [
      str(i.id),
      str(i.name),
      str(lookupKey(i.name)),
      arr(i.aliases),
      arr(i.excludes ?? []),
      str(i.kind),
      str(i.purpose),
      str(i.concern),
      arr(i.seaGroups),
      str(i.note),
      arr([]),
      str('seed'),
    ].join(', '),
  );

  return [
    '-- Generated from src/domain/ingredients-db.ts by scripts/seed-sql.test.ts. Do not edit by hand.',
    '-- Placeholder content with no cited sources: a starting point, not verified fact.',
    'insert into public.ingredients',
    '  (id, name, lookup_key, aliases, excludes, kind, purpose, concern, sea_groups, note, sources, rating_origin)',
    'values',
    rows.map((row) => `  (${row})`).join(',\n'),
    'on conflict (id) do nothing;',
    '',
  ].join('\n');
}
