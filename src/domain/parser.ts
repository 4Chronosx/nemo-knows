import type { IngredientKind, ParsedIngredient } from './types';

/** "Active ingredients:", "Inactive:", "Other ingredients:" or plain "Ingredients:". */
const HEADER = /\b(inactive|active|other)(?:\s+ingredients?)?\s*:|\bingredients?\s*:/gi;

interface Section {
  kind?: IngredientKind;
  text: string;
}

function splitSections(text: string): Section[] {
  const sections: Section[] = [];
  let kind: IngredientKind | undefined;
  let last = 0;
  for (const match of text.matchAll(HEADER)) {
    sections.push({ kind, text: text.slice(last, match.index) });
    const word = match[1]?.toLowerCase();
    kind = word === 'active' ? 'active' : word ? 'inactive' : undefined;
    last = match.index + match[0].length;
  }
  sections.push({ kind, text: text.slice(last) });
  return sections;
}

/** Splits on , ; newline and bullets, but not inside parentheses. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '\n' || ch === '\r') depth = 0; // an unclosed "(" must not swallow later lines
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && /[,;\n\r•·]/.test(ch)) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

function cleanToken(raw: string): { name: string; percent?: number } | null {
  const percentMatch = raw.match(/(\d+(?:\.\d+)?)\s*%/);
  const percent = percentMatch ? parseFloat(percentMatch[1]) : undefined;

  let text = raw;
  let previous: string;
  do {
    previous = text;
    // Amounts and codes like "(2 EO)" or "(CI 77891)" go. Words like "(Water)" stay.
    text = text.replace(/\([^()]*\)/g, (group) => (/\d/.test(group) ? '' : group));
  } while (text !== previous);

  const name = text
    .replace(/\d+(?:\.\d+)?\s*%/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '');

  if (name.length < 2) return null;
  return percent === undefined ? { name } : { name, percent };
}

/**
 * Reads the ingredient names off a pasted label.
 * Understands section headers, percentages, parenthetical amounts and duplicates.
 */
export function parseIngredients(text: string): ParsedIngredient[] {
  const result: ParsedIngredient[] = [];
  const seen = new Set<string>();

  for (const section of splitSections(text)) {
    for (const raw of splitTopLevel(section.text)) {
      const cleaned = cleanToken(raw);
      if (!cleaned) continue;
      const key = cleaned.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(section.kind ? { ...cleaned, kind: section.kind } : cleaned);
    }
  }
  return result;
}
