import { createCsvReader } from './csv-rows.ts';

type Row = Record<string, string>;

function read(text: string, wanted: string[], chunkSize = text.length || 1): Row[] {
  const rows: Row[] = [];
  const reader = createCsvReader(['a', 'b', 'c'], wanted, (row) => rows.push(row));
  for (let i = 0; i < text.length; i += chunkSize) reader.write(text.slice(i, i + chunkSize));
  reader.end();
  return rows;
}

describe('createCsvReader', () => {
  it('returns the wanted columns of each row by name', () => {
    expect(read('1,2,3\n4,5,6\n', ['b'])).toEqual([{ b: '2' }, { b: '5' }]);
  });

  it('can return several columns, in any order of the header', () => {
    expect(read('1,2,3\n', ['c', 'a'])).toEqual([{ a: '1', c: '3' }]);
  });

  it('reads quoted fields holding commas, line breaks and doubled quotes', () => {
    const text = '"x, y","line one\nline two","say ""hi"""\n';
    expect(read(text, ['a', 'b', 'c'])).toEqual([
      { a: 'x, y', b: 'line one\nline two', c: 'say "hi"' },
    ]);
  });

  it('steps over unwanted quoted columns that contain commas', () => {
    expect(read('"p, q",2,3\n', ['b', 'c'])).toEqual([{ b: '2', c: '3' }]);
  });

  it('gives the same rows however the text is split into chunks', () => {
    const text = '"x, y","a ""b"" c",3\r\n4,"",6\r\n';
    const whole = read(text, ['a', 'b', 'c']);
    expect(read(text, ['a', 'b', 'c'], 1)).toEqual(whole);
    expect(read(text, ['a', 'b', 'c'], 5)).toEqual(whole);
  });

  it('handles Windows line endings', () => {
    expect(read('1,2,3\r\n4,5,6\r\n', ['c'])).toEqual([{ c: '3' }, { c: '6' }]);
  });

  it('returns empty text for empty fields', () => {
    expect(read('1,,3\n', ['a', 'b', 'c'])).toEqual([{ a: '1', b: '', c: '3' }]);
  });

  it('emits a last row that has no trailing line break, once end() is called', () => {
    expect(read('1,2,3\n4,5,6', ['a'])).toEqual([{ a: '1' }, { a: '4' }]);
  });

  it('does not invent a row after the final line break', () => {
    expect(read('1,2,3\n', ['a'])).toHaveLength(1);
  });

  it('rejects a wanted column that is not in the header', () => {
    expect(() => createCsvReader(['a', 'b'], ['z'], () => {})).toThrow(/z/);
  });
});
