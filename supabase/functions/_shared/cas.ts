/**
 * Turns a bare-digit CAS number ("131577", how ECOTOX stores them) into its hyphenated
 * form ("131-57-7"), or returns null when it is not a real CAS number: the check digit
 * must match, which also screens out other identifiers that are all digits.
 */
export function formatCas(value: string): string | null {
  if (!/^\d{5,10}$/.test(value)) return null;
  const body = value.slice(0, -1);
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += Number(body[body.length - 1 - i]) * (i + 1);
  if (sum % 10 !== Number(value.slice(-1))) return null;
  return `${value.slice(0, -3)}-${value.slice(-3, -1)}-${value.slice(-1)}`;
}

/** The valid hyphenated CAS numbers among `texts` (for example a compound's synonyms), once each. */
export function findCasNumbers(texts: readonly string[]): string[] {
  const found = new Set<string>();
  for (const text of texts) {
    if (!/^\d{2,7}-\d{2}-\d$/.test(text)) continue;
    const cas = formatCas(text.replace(/-/g, ''));
    if (cas) found.add(cas);
  }
  return [...found];
}
