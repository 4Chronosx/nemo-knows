/**
 * A forgiving form of an ingredient name for matching against reference data:
 * accents removed, lowercase, and every run of punctuation or spaces becomes one
 * space. "Benzophenone-3" and the taxonomy slug "benzophenone-3" both give
 * "benzophenone 3", and "ethylhexyl-methoxycinnamate" matches the label's spaces.
 *
 * Used by scripts/build-ingredient-functions.ts to store names and at lookup time
 * to query them, so both sides must keep using this one function.
 */
export function matchKey(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
