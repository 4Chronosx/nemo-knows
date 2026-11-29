/** A SQL string literal: single quotes doubled so a value can never break out of it. */
export const str = (value: string): string => `'${value.replace(/'/g, "''")}'`;

/** A SQL text[] literal. */
export const arr = (values: readonly string[]): string =>
  `array[${values.map(str).join(', ')}]::text[]`;
