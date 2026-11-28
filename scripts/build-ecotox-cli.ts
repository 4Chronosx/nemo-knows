// Run by hand (Node 22.18+ runs TypeScript directly):
//   node scripts/build-ecotox-cli.ts <aquatic-all-....csv> <output.sql>
// The input is the "aquatic-all" CSV from https://gaftp.epa.gov/ecotox/data-pulls/ (about 2 GB,
// unzipped). It is streamed, so memory use stays small. The logic and its tests are in
// build-ecotox.ts and csv-rows.ts.
import { closeSync, createReadStream, openSync, readSync, writeFileSync } from 'node:fs';

import { buildToxicitySql, createToxicityAggregator, ECOTOX_COLUMNS } from './build-ecotox.ts';
import { createCsvReader } from './csv-rows.ts';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('Usage: node scripts/build-ecotox-cli.ts <aquatic-all-....csv> <output.sql>');
  process.exit(1);
}

// The header row is read on its own; column names contain no commas or quotes.
const fd = openSync(input, 'r');
const buffer = Buffer.alloc(1 << 16);
const bytesRead = readSync(fd, buffer, 0, buffer.length, 0);
closeSync(fd);
const headerLine = buffer.toString('utf8', 0, bytesRead).split('\n')[0];
if (headerLine.length === bytesRead) {
  console.error('Could not find the end of the header row in the first 64 KB.');
  process.exit(1);
}
const header = headerLine
  .replace(/\r$/, '')
  .split(',')
  .map((name) => name.replace(/^"|"$/g, ''));

const aggregator = createToxicityAggregator();
let results = 0;
const reader = createCsvReader(header, ECOTOX_COLUMNS, (row) => {
  results++;
  aggregator.add(row);
});

const stream = createReadStream(input, {
  start: Buffer.byteLength(headerLine, 'utf8') + 1,
  encoding: 'utf8',
  highWaterMark: 1 << 24,
});
stream.on('data', (chunk) => reader.write(String(chunk)));
stream.on('error', (error) => {
  console.error(error);
  process.exit(1);
});
stream.on('end', () => {
  reader.end();
  const rows = aggregator.rows();
  writeFileSync(output, buildToxicitySql(rows));
  console.log(`Read ${results} results; wrote ${rows.length} chemicals to ${output}`);
});
