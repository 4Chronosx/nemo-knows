-- The sea-life groups each chemical affects, worked out by scripts/build-ecotox.ts from the
-- taxonomy of the organisms in the ECOTOX results: a group is listed when its own median
-- result is at or below 10 mg/L (the moderate bound of the rating rule). Group ids are the
-- app's: coral, fish, algae, shellfish, urchin, mammal. find_aquatic_toxicity returns whole
-- rows, so it picks this column up without being redefined.

alter table public.aquatic_toxicity
  add column sea_groups text[] not null default '{}';
