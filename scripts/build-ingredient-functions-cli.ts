// Run by hand (Node 22.18+ runs TypeScript directly):
//   node scripts/build-ingredient-functions-cli.ts <ingredients-cosing-obf.json> <output.sql>
// Download the input from https://static.openbeautyfacts.org/data/taxonomies/ingredients-cosing-obf.json
// The logic and its tests are in build-ingredient-functions.ts.
import { readFileSync, writeFileSync } from 'node:fs';

import {
  buildFunctionsSql,
  distillFunctions,
  type Taxonomy,
} from './build-ingredient-functions.ts';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error(
    'Usage: node scripts/build-ingredient-functions-cli.ts <ingredients-cosing-obf.json> <output.sql>',
  );
  process.exit(1);
}

const taxonomy = JSON.parse(readFileSync(input, 'utf8')) as Taxonomy;
const rows = distillFunctions(taxonomy);
writeFileSync(output, buildFunctionsSql(rows));
console.log(`Wrote ${rows.length} of ${Object.keys(taxonomy).length} taxonomy entries to ${output}`);
