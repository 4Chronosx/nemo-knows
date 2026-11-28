# Backend (Supabase)

Ratings for ingredients the app doesn't know on-device. The app calls the
`lookup-ingredient` Edge Function, which checks the `ingredients` table first and,
on a miss, asks GPT-4o (through OpenRouter) for a best-guess rating, caches it
marked as an estimate, and returns it. The OpenRouter key exists only as a
function secret.

## One-time setup

1. In the Supabase dashboard: **Authentication > Sign In / Providers > Allow anonymous sign-ins** (turn on).
2. `supabase login`, then `supabase link --project-ref <ref>`.
3. `supabase db push` (creates the tables and loads the seed ingredients).
4. Set the model key without printing it (values come from `.env`):
   `supabase secrets set OPEN_ROUTER_API_KEY=<key>`
5. `supabase functions deploy lookup-ingredient`

## Where things live

- `functions/_shared/` holds all the logic and its Jest tests (`npm test`). Deno is not needed.
- `functions/lookup-ingredient/index.ts` only wires Supabase and OpenRouter into that logic.
- `migrations/*_seed_ingredients.sql` is generated from `src/domain/ingredients-db.ts`. If the seed
  changes, add a new migration rather than editing the old one (`scripts/seed-sql.ts` builds the SQL).
- Limits (30 lookups per install per hour, 2000 per day for the whole app) are constants at the top
  of `functions/lookup-ingredient/index.ts`.
