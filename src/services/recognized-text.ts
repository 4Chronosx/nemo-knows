/** Fewer letters than this is a smudge or a barcode, not an ingredient list. */
const MIN_LETTERS = 10;

/**
 * Turns the lines the phone's text recogniser found into one block of text, or null when the
 * photo had no readable text. Android returns text blocks and iOS returns lines; both are
 * joined with line breaks, and the backend works out where the ingredient list is.
 */
export function recognizedLinesToText(lines: readonly string[]): string | null {
  const text = lines
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  return letters >= MIN_LETTERS ? text : null;
}
