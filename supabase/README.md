# Backend (Supabase)

Ratings for ingredients the app doesn't know on-device. The app calls the
`lookup-ingredient` Edge Function, which checks the `ingredients` table first and, on a
miss, rates the ingredient from public data and caches the result:

1. **Gather facts** from public sources: chemical identity (PubChem), cosmetic functions
   (Open Beauty Facts, derived from CosIng), acute aquatic toxicity (EPA ECOTOX) and a
   small hand-kept regulation list.
2. **Rate by rules** when the facts allow it. The model only writes the plain-language
   note and the sea-life tags; it cannot change the rating. The row is stored as
   `rating_origin = 'rules'` with the names of the sources used in `sources`.
3. **Fall back to a labelled estimate** (`rating_origin = 'llm_estimate'`, shown as
   "limited data") when there is nothing to rate from.

Model keys exist only as function secrets. The app itself holds no model key.

> **Status:** covered by unit tests (`npm test`) and checked live on 2026-11-29 against the
> linked Supabase project (see "Live check" at the end). Not yet signed off by the project
> owner.

## One-time setup

1. In the Supabase dashboard: **Authentication > Sign In / Providers > Allow anonymous sign-ins** (turn on).
2. `supabase login`, then `supabase link --project-ref <ref>`.
3. `supabase db push` (creates the tables and functions and loads the seed ingredients).
4. Load the two reference tables (see "Loading the reference data").
5. Set the model key without printing it (values come from `.env`):
   `supabase secrets set OPEN_ROUTER_API_KEY=<key>`
6. `supabase functions deploy lookup-ingredient`

## Label photo cleanup (`clean-label`)

The app reads a label photo on the phone and sends only the text to the `clean-label`
function. A model picks out the ingredient list and fixes scan mistakes ("0xybenzone" becomes
"Oxybenzone"). It needs at least one model key, set as a function secret:

| Secret | What it does |
|---|---|
| `GEMINI_API_KEY` | A Google AI Studio key. Tried first, because its free tier costs nothing. |
| `OPEN_ROUTER_API_KEY` | Tried after Gemini, or on its own when there is no Gemini key. Needs credit: OpenRouter holds back the worst-case cost of a request up front and refuses it (HTTP 402) when the balance can't cover that, even though a scan costs a fraction of a cent. |
| `CLEAN_LABEL_MODELS` | Optional. Comma-separated Gemini models to try, best first. Defaults to `gemini-3.5-flash-lite,gemini-flash-lite-latest`. Model names get retired (the 2.5 models already were for new users), so this can change without a code change. |

```
supabase secrets set GEMINI_API_KEY=<key>
supabase functions deploy clean-label
```

A model that fails (busy, retired, out of credit, timed out) is skipped for the next one in
order: each Gemini model, then OpenRouter. Every skip is logged as
`clean-label: <model> failed: <reason>` (`supabase functions logs clean-label`), because the
app only ever shows one generic "something went wrong" message. Free tiers have request
limits and different data terms from paid ones; only label text is sent, never the photo.

## Data sources, access and limits

| Source | Used for | How it is read | Access and limits |
|---|---|---|---|
| [PubChem](https://pubchem.ncbi.nlm.nih.gov/docs/programmatic-access) (PUG REST) | Chemical identity: the compound and its CAS numbers | Live, one request per lookup that misses the cache | No key. PubChem asks scripts to stay under **5 requests per second**; requests time out at 30 s (we cut off at 8 s). Nothing in the code enforces the rate: the per-install quota below keeps us well under it for now. |
| [EPA ECOTOX Knowledgebase](https://cfpub.epa.gov/ecotox) | Acute aquatic toxicity (LC50 / EC50) | Bulk download, summarised into `aquatic_toxicity` | No key and no rate limit: the "aquatic-all" CSV is downloaded from [gaftp.epa.gov/ecotox/data-pulls](https://gaftp.epa.gov/ecotox/data-pulls/) (about 391 MB zipped, 2.1 GB as CSV). EPA updates it periodically; we refresh by hand. |
| [Open Beauty Facts](https://world.openbeautyfacts.org) ingredient taxonomy | Cosmetic functions per ingredient (the CosIng data) | Two static JSON files, summarised into `ingredient_functions` | No key. Licensed under the [ODbL](https://opendatacommons.org/licenses/odbl/): keep the attribution in the generated SQL header and in the app's credits. |
| Regulation list | Forces a high rating for ingredients restricted in a region | In code: `functions/_shared/regulations.ts` | Hand-maintained. Each entry carries its source URL. |

The issue originally named EPA CompTox for toxicity. It is not used: its API needs a key
requested by email, and no rate limits are published. ECOTOX is EPA's own aquatic
toxicity data and can be downloaded in bulk.

## Rating rules

All in `functions/_shared/rating-rules.ts`; changing a threshold needs the project owner's
sign-off.

- The rating comes from the **median** of a chemical's acute aquatic LC50 / EC50 results,
  in mg/L: below 1 is **high**, 1 to 10 (inclusive) is **moderate**, above 10 is **low**.
  The median is used rather than the lowest result because the lowest of any species
  rates almost half of all chemicals high.
- At least **3 results** are needed; with fewer there is not enough to rate from.
- Only exact values count. Results qualified with `>` or `<` are bounds, not measurements.
- A **regulation-list match forces high**, even with no toxicity data.
- With no usable data the ingredient gets the labelled model estimate.
- **Sea-life tags are worked out from the data, never by the model.** Each organism in the
  ECOTOX results is mapped by its taxonomy to one of the app's groups
  (`functions/_shared/sea-groups.ts`): fish; coral = Anthozoa; algae = the algal phyla and
  cyanobacteria; shellfish = molluscs; urchin = echinoderms and crustaceans, as the product
  groups them; mammal = reptiles and mammals. A chemical gets a group when that group's own
  median result is at or below 10 mg/L. A regulation adds the groups it protects (coral, for
  the reef laws). `people` is never set from data. The model only writes the note, and is
  told which groups the data names.
- If a source failed while gathering facts, the result is returned but **not cached**, so an
  outage never leaves a lasting guess in the database.

`kind` (active or inactive) and `purpose` come from the CosIng functions
(`functions/_shared/functions.ts`). This is a rule of thumb: an ingredient listed only with
supporting functions (triclosan: deodorant, preservative) comes out inactive.

## Loading the reference data

Both tables are built from public downloads that are kept outside git. They are loaded with
`scripts/load-reference-data-cli.ts`, which uploads the rows through the project's REST API,
so no `psql` or SQL editor is needed. Re-running it on a newer download refreshes the rows.
The scripts need Node 22.18 or newer, which runs TypeScript directly; a harmless
`MODULE_TYPELESS_PACKAGE_JSON` warning is printed.

The loader needs two environment variables: `SUPABASE_URL` (`https://<ref>.supabase.co`) and
`SUPABASE_SERVICE_ROLE_KEY` (from the project's API settings). The key is only sent as a
request header and is never printed; keep it out of git and shell history.

**Aquatic toxicity** (`aquatic_toxicity`, about 5,400 chemicals):

```bash
# unzip aquatic-all-<date>.zip from gaftp.epa.gov/ecotox/data-pulls/ into its own folder, then
node scripts/load-reference-data-cli.ts ecotox <folder>/aquatic-all-<date>.csv
```

**Cosmetic functions** (`ingredient_functions`, about 22,000 rows):

```bash
curl -O https://static.openbeautyfacts.org/data/taxonomies/ingredients-cosing-obf.json
node scripts/load-reference-data-cli.ts functions ingredients-cosing-obf.json
```

To get SQL instead (to review it, or to run it with `psql`), use
`scripts/build-ecotox-cli.ts <csv> <out.sql>` and
`scripts/build-ingredient-functions-cli.ts <json> <out.sql>`; the generated files upsert too.
Do not commit the downloads or the generated SQL.

## Where things live

- `functions/_shared/` holds all the logic and its Jest tests (`npm test`). Deno is not needed.
  - `handle-lookup.ts`: the lookup flow. `fact-retriever.ts`: gathers the facts.
  - `rating-rules.ts`, `regulations.ts`, `functions.ts`: the rules and the lists.
  - `grounded.ts`, `estimate.ts`: build the row to cache (model output is untrusted).
  - `prompt.ts`: the two model requests (explanation, and the no-data estimate).
  - `sources/pubchem.ts` and `fixtures/`: the PubChem reader and its recorded responses.
- `functions/lookup-ingredient/index.ts` only wires Supabase, PubChem and OpenRouter into that logic.
- `migrations/` creates the tables and lookup functions. `*_seed_ingredients.sql` is generated
  from `src/domain/ingredients-db.ts`; if the seed changes, add a new migration rather than
  editing the old one.
- `scripts/` builds and loads the two reference tables and builds the seed SQL
  (`load-reference-data-cli.ts` uploads rows over REST; the `build-*-cli.ts` scripts write SQL).
- Limits (30 lookups per install per hour, 2000 per day for the whole app) are constants at
  the top of `functions/lookup-ingredient/index.ts`.

## Known limitations

- **PubChem can resolve a name to the wrong compound.** "vitamin e" resolved to an odd
  compound rather than tocopherol. The reader only accepts a compound that lists the name
  asked for, but that does not catch every case, and a wrong CAS number means wrong
  toxicity data.
- **The regulation list is partly unverified.** Hawaii is written from the statute; Palau
  and Thailand come from press reports and should be checked against the primary text.
  Palau's law lists ten chemicals but only the five that several outlets agree on are in.
- **Seed ratings are never overridden.** Cached and seed rows are found first, so the rules
  only apply to ingredients the app did not already know. Existing cached estimates stay
  estimates until they are re-rated.
- **Sea-life tags reflect the organisms tested in the lab,** which include freshwater species
  (rainbow trout, water fleas, green algae). A "fish" tag means fish were affected in tests,
  not necessarily marine fish.

## Live check (2026-11-29)

Run against the linked project: the migrations applied cleanly, both tables loaded (5,416
chemicals and 21,900 ingredients, matching the build scripts' counts), and the function was
deployed. Eight lookups through an anonymous sign-in gave:

- 4-methylbenzylidene camphor: rules, high (regulation list), noted as banned in Palau and Thailand.
- Propylene glycol and formaldehyde: rules, low, from ECOTOX toxicity data. A repeat lookup
  came from the cache.
- Xanthan gum: labelled estimate, since nothing could rate it.
- A made-up name and a name containing instructions: "not an ingredient".

Seen, and what happened to it:

- Sea-life tags came back empty for the rules-rated high ingredient. **Fixed:** tags now come
  from the data (see "Rating rules"). Re-checked live: 4-methylbenzylidene camphor carries
  coral (from the regulation), formaldehyde carries algae, and benzalkonium chloride carries
  fish, algae, shellfish and urchin.
- Notes used terms such as "median toxicity threshold". **Fixed:** the prompt asks for plain
  words and not to name sea life the data does not list.
- Formaldehyde rates low because its median acute aquatic result is above 10 mg/L; that is the
  threshold working as written.
- The "a source failed, so don't cache" path is covered by unit tests but was not triggered live.

Still to do: the project owner signs off on the thresholds, the median rule and the
regulation list.
