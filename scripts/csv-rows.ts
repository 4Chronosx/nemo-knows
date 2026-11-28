export interface CsvReader {
  /** Feeds the next piece of text; pieces may end anywhere, even inside a quoted field. */
  write(chunk: string): void;
  /** Call once after the last piece, to emit a final row that has no line break after it. */
  end(): void;
}

const QUOTE = 34;
const COMMA = 44;
const NEWLINE = 10;
const RETURN = 13;

/**
 * A streaming CSV reader for files too big to load whole. It hands `onRow` an object
 * holding only the `wanted` columns (looked up by name in `header`); every other
 * column is skipped without being copied, which keeps a 2 GB file fast.
 * Quoted fields may contain commas, line breaks and doubled quotes.
 */
export function createCsvReader(
  header: readonly string[],
  wanted: readonly string[],
  onRow: (row: Record<string, string>) => void,
): CsvReader {
  const wantedName: (string | undefined)[] = header.map(() => undefined);
  for (const name of wanted) {
    const column = header.indexOf(name);
    if (column < 0) throw new Error(`Column "${name}" is not in the header`);
    wantedName[column] = name;
  }

  let row: Record<string, string> = {};
  let column = 0;
  let field = '';
  let inQuotes = false;
  let sawQuote = false; // the previous character was a quote inside a quoted field
  let rowHasContent = false;

  const endField = () => {
    const name = wantedName[column];
    if (name !== undefined) row[name] = field;
    field = '';
    column++;
  };
  const endRow = () => {
    endField();
    onRow(row);
    row = {};
    column = 0;
    rowHasContent = false;
  };

  return {
    write(chunk) {
      for (let i = 0; i < chunk.length; i++) {
        const code = chunk.charCodeAt(i);
        if (sawQuote) {
          sawQuote = false;
          if (code === QUOTE) {
            if (wantedName[column] !== undefined) field += '"';
            continue;
          }
          inQuotes = false; // that quote closed the field; handle this character normally
        }
        if (inQuotes) {
          if (code === QUOTE) sawQuote = true;
          else if (wantedName[column] !== undefined) field += chunk[i];
          continue;
        }
        if (code === QUOTE) {
          inQuotes = true;
          rowHasContent = true;
        } else if (code === COMMA) {
          endField();
          rowHasContent = true;
        } else if (code === NEWLINE) {
          if (rowHasContent || field !== '') endRow();
        } else if (code !== RETURN) {
          if (wantedName[column] !== undefined) field += chunk[i];
          rowHasContent = true;
        }
      }
    },
    end() {
      if (rowHasContent || field !== '') endRow();
    },
  };
}
