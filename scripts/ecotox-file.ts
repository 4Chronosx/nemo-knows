import { closeSync, createReadStream, openSync, readSync } from 'node:fs';

import { createToxicityAggregator, ECOTOX_COLUMNS, type ToxicityRow } from './build-ecotox.ts';
import { createCsvReader } from './csv-rows.ts';

/**
 * Streams the ECOTOX "aquatic-all" CSV (about 2 GB) and summarises it: one row per chemical.
 * The file is read in pieces, so memory use stays small. The summarising rules and their
 * tests are in build-ecotox.ts; this only does the reading.
 */
export async function readToxicityRows(
  file: string,
): Promise<{ rows: ToxicityRow[]; results: number }> {
  // The header row is read on its own; column names contain no commas or quotes.
  const fd = openSync(file, 'r');
  const buffer = Buffer.alloc(1 << 16);
  const bytesRead = readSync(fd, buffer, 0, buffer.length, 0);
  closeSync(fd);
  const headerLine = buffer.toString('utf8', 0, bytesRead).split('\n')[0];
  if (headerLine.length === bytesRead) {
    throw new Error('Could not find the end of the header row in the first 64 KB.');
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

  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(file, {
      start: Buffer.byteLength(headerLine, 'utf8') + 1,
      encoding: 'utf8',
      highWaterMark: 1 << 24,
    });
    stream.on('data', (chunk) => reader.write(String(chunk)));
    stream.on('error', reject);
    stream.on('end', () => {
      reader.end();
      resolve();
    });
  });

  return { rows: aggregator.rows(), results };
}
