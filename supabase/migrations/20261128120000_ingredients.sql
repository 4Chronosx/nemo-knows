-- Ingredient ratings (seed + cached model estimates) and lookup rate limiting.
-- Only the Edge Function (service role) reads or writes these tables: RLS is on
-- and there are deliberately no policies for the anon/authenticated roles.

create table public.ingredients (
  id            text primary key,
  name          text not null,
  -- lowercased, trimmed, single-spaced name; must match lookupKey() in the app
  lookup_key    text not null unique,
  aliases       text[] not null default '{}',
  excludes      text[] not null default '{}',
  kind          text not null check (kind in ('active', 'inactive')),
  purpose       text not null,
  concern       text not null check (concern in ('high', 'moderate', 'low')),
  sea_groups    text[] not null default '{}',
  note          text not null,
  -- names of the data sources behind the rating ('llm-estimate' for model guesses)
  sources       text[] not null default '{}',
  rating_origin text not null check (rating_origin in ('seed', 'rules', 'llm_estimate')),
  created_at    timestamptz not null default now()
);

create index ingredients_aliases_idx on public.ingredients using gin (aliases);

alter table public.ingredients enable row level security;

-- Cache lookup by exact key or exact alias. A function (not a PostgREST filter)
-- so the name is always passed as a parameter and never parsed as filter syntax.
create function public.find_ingredient(p_key text)
returns setof public.ingredients
language sql
stable
set search_path = ''
as $$
  select *
  from public.ingredients
  where lookup_key = p_key or aliases @> array[p_key]
  order by (lookup_key = p_key) desc
  limit 1;
$$;

create table public.lookup_usage (
  bucket       text not null,
  window_start timestamptz not null,
  count        integer not null default 0,
  primary key (bucket, window_start)
);

alter table public.lookup_usage enable row level security;

-- Spends one lookup. Returns false when this install is over its hourly limit or
-- the whole app is over its daily limit (a cost ceiling, since anonymous sign-ins
-- are cheap to create). The attempt is counted even when refused.
create function public.consume_lookup(p_user uuid, p_user_limit integer, p_global_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_count   integer;
  global_count integer;
begin
  insert into public.lookup_usage as u (bucket, window_start, count)
  values ('user:' || p_user::text, date_trunc('hour', now()), 1)
  on conflict (bucket, window_start) do update set count = u.count + 1
  returning count into user_count;

  if user_count > p_user_limit then
    return false;
  end if;

  insert into public.lookup_usage as g (bucket, window_start, count)
  values ('global', date_trunc('day', now()), 1)
  on conflict (bucket, window_start) do update set count = g.count + 1
  returning count into global_count;

  return global_count <= p_global_limit;
end;
$$;

revoke all on function public.find_ingredient(text) from public, anon, authenticated;
revoke all on function public.consume_lookup(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.find_ingredient(text) to service_role;
grant execute on function public.consume_lookup(uuid, integer, integer) to service_role;
