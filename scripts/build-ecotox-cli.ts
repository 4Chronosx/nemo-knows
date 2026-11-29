// Run by hand (Node 22.18+ runs TypeScript directly):
//   node scripts/build-ecotox-cli.ts <aquatic-all-....csv> <output.sql>
// The input is the "aquatic-all" CSV from https://gaftp.epa.gov/ecotox/data-pulls/ (about 2 GB,
// unzipped). It is streamed, so memory use stays small. The logic and its tests are in
// build-ecotox.ts and csv-rows.ts; the reading is in ecotox-file.ts. To load the table
// without psql, use load-reference-data-cli.ts instead.
import { writeFileSync } from 'node:fs';

import { buildToxicitySql } from './build-ecotox.ts';
import { readToxicityRows } from './ecotox-file.ts';

async function main(): Promise<void> {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error('Usage: node scripts/build-ecotox-cli.ts <aquatic-all-....csv> <output.sql>');
    process.exit(1);
  }
  const { rows, results } = await readToxicityRows(input);
  writeFileSync(output, buildToxicitySql(rows));
  console.log(`Read ${results} results; wrote ${rows.length} chemicals to ${output}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Build failed');
  process.exit(1);
});
