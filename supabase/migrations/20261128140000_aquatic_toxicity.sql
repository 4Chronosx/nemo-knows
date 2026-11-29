-- Acute aquatic toxicity per chemical, summarised from the US EPA ECOTOX Knowledgebase by
-- scripts/build-ecotox.ts; this migration only creates the table. The rating rules read
-- these numbers (in mg/L) to rate ingredients. Only the Edge Function (service role) reads
-- it: RLS is on and there are deliberately no policies for the anon/authenticated roles.

create table public.aquatic_toxicity (
  -- CAS number with hyphens, e.g. '131-57-7'
  cas             text primary key,
  name            text not null default '',
  -- lowest and median of the chemical's exact LC50 / EC50 results, in mg/L
  lowest_mg_per_l double precision not null check (lowest_mg_per_l > 0),
  median_mg_per_l double precision not null check (median_mg_per_l > 0),
  -- how many results those two numbers come from
  results         integer not null check (results > 0)
);

alter table public.aquatic_toxicity enable row level security;
