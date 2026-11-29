// Loads a reference table straight into the Supabase project through its REST API, so no
// psql or SQL editor is needed. Run by hand (Node 22.18+ runs TypeScript directly):
//   node scripts/load-reference-data-cli.ts <functions|ecotox> <file>
//   functions: ingredients-cosing-obf.json from static.openbeautyfacts.org/data/taxonomies/
//   ecotox:    the unzipped aquatic-all-<date>.csv from gaftp.epa.gov/ecotox/data-pulls/
// Environment: SUPABASE_URL (https://<ref>.supabase.co) and SUPABASE_SERVICE_ROLE_KEY.
// Safe to re-run: existing rows are updated. The key is only sent as a request header.
import { readFileSync } from 'node:fs';

import { distillFunctions, type Taxonomy } from './build-ingredient-functions.ts';
import { readToxicityRows } from './ecotox-file.ts';
import { toToxicityDbRow, upsertRows } from './rest-load.ts';

const USAGE =
  'Usage: node scripts/load-reference-data-cli.ts <functions|ecotox> <file>\n' +
  'Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.';

async function main(): Promise<void> {
  const [kind, file] = process.argv.slice(2);
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if ((kind !== 'functions' && kind !== 'ecotox') || !file || !url || !serviceKey) {
    console.error(USAGE);
    process.exit(1);
  }
  const target = { url, serviceKey };

  if (kind === 'functions') {
    const rows = distillFunctions(JSON.parse(readFileSync(file, 'utf8')) as Taxonomy);
    const sent = await upsertRows(target, 'ingredient_functions', rows);
    console.log(`ingredient_functions: sent ${sent} rows`);
  } else {
    const { rows } = await readToxicityRows(file);
    const sent = await upsertRows(target, 'aquatic_toxicity', rows.map(toToxicityDbRow));
    console.log(`aquatic_toxicity: sent ${sent} rows`);
  }
}

main().catch((error: unknown) => {
  // Only the message is printed; it never contains the key.
  console.error(error instanceof Error ? error.message : 'Loading failed');
  process.exit(1);
});
