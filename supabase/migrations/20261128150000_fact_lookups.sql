-- Lookups the fact retriever uses on the two reference tables. Functions (not PostgREST
-- filters) so names and CAS numbers are always passed as parameters and never parsed as
-- filter syntax. Only the Edge Function (service role) may call them.

-- Rows whose names or CAS numbers overlap the given ones. The retriever picks the best
-- match; the limit only guards against a name that is shared very widely.
create function public.find_ingredient_functions(p_names text[], p_cas text[])
returns setof public.ingredient_functions
language sql
stable
set search_path = ''
as $$
  select *
  from public.ingredient_functions
  where names && p_names or cas && p_cas
  limit 20;
$$;

create function public.find_aquatic_toxicity(p_cas text[])
returns setof public.aquatic_toxicity
language sql
stable
set search_path = ''
as $$
  select *
  from public.aquatic_toxicity
  where cas = any (p_cas);
$$;

revoke all on function public.find_ingredient_functions(text[], text[]) from public, anon, authenticated;
revoke all on function public.find_aquatic_toxicity(text[]) from public, anon, authenticated;
grant execute on function public.find_ingredient_functions(text[], text[]) to service_role;
grant execute on function public.find_aquatic_toxicity(text[]) to service_role;
