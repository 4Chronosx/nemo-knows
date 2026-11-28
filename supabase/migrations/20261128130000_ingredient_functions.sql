-- Cosmetic functions per ingredient (e.g. 'uv-filter'), used to describe unknown
-- ingredients. Reference data from the Open Beauty Facts ingredient taxonomy (which is
-- derived from CosIng), loaded by scripts/build-ingredient-functions.ts; this migration
-- only creates the table. Only the Edge Function (service role) reads it: RLS is on and
-- there are deliberately no policies for the anon/authenticated roles.

create table public.ingredient_functions (
  -- taxonomy id without its "en:" prefix, e.g. 'benzophenone-3'
  id        text primary key,
  -- matchKey() forms of the INCI and INN names (see supabase/functions/_shared/match-key.ts)
  names     text[] not null default '{}',
  -- CAS numbers, to match against the ones PubChem returns
  cas       text[] not null default '{}',
  functions text[] not null
);

create index ingredient_functions_names_idx on public.ingredient_functions using gin (names);
create index ingredient_functions_cas_idx on public.ingredient_functions using gin (cas);

alter table public.ingredient_functions enable row level security;
