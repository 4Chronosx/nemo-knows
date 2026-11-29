import { chunk, toToxicityDbRow, upsertRows } from './rest-load.ts';

const SECRET = 'service-key-value-that-must-never-leak';
const target = (fetchFn: unknown, url = 'https://abc.supabase.co') =>
  ({ url, serviceKey: SECRET, fetchFn }) as never;

const ok = () => ({ ok: true, status: 201, text: async () => '' });
const fakeFetch = (reply: () => unknown = ok) =>
  jest.fn(async (_url: string, _init: { method: string; headers: Record<string, string>; body: string }) => reply());

describe('chunk', () => {
  it('splits a list into batches of the given size, keeping order', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('gives no batches for an empty list', () => {
    expect(chunk([], 3)).toEqual([]);
  });

  it.each([0, -1, 1.5])('refuses a batch size of %s', (size) => {
    expect(() => chunk([1], size)).toThrow();
  });
});

describe('toToxicityDbRow', () => {
  it('maps a summary row onto the table’s column names', () => {
    expect(
      toToxicityDbRow({
        cas: '131-57-7',
        name: 'X',
        lowestMgPerL: 0.5,
        medianMgPerL: 2,
        results: 3,
        seaGroups: ['coral'],
      }),
    ).toEqual({
      cas: '131-57-7',
      name: 'X',
      lowest_mg_per_l: 0.5,
      median_mg_per_l: 2,
      results: 3,
      sea_groups: ['coral'],
    });
  });
});

describe('upsertRows', () => {
  const rows = [1, 2, 3, 4, 5].map((n) => ({ id: `row-${n}` }));

  it('posts each batch to the table’s REST endpoint, updating rows that already exist', async () => {
    const fetchFn = fakeFetch();
    const sent = await upsertRows(target(fetchFn), 'ingredient_functions', rows, 2);
    expect(sent).toBe(5);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://abc.supabase.co/rest/v1/ingredient_functions');
    expect(init.method).toBe('POST');
    expect(init.headers.Prefer).toContain('resolution=merge-duplicates');
    expect(JSON.parse(init.body)).toEqual([{ id: 'row-1' }, { id: 'row-2' }]);
  });

  it('authenticates with the key as a header', async () => {
    const fetchFn = fakeFetch();
    await upsertRows(target(fetchFn), 'aquatic_toxicity', rows, 10);
    const { headers } = fetchFn.mock.calls[0][1];
    expect(headers.apikey).toBe(SECRET);
    expect(headers.Authorization).toBe(`Bearer ${SECRET}`);
  });

  it('ignores a trailing slash on the project URL', async () => {
    const fetchFn = fakeFetch();
    await upsertRows(target(fetchFn, 'https://abc.supabase.co/'), 'aquatic_toxicity', rows, 10);
    expect(fetchFn.mock.calls[0][0]).toBe('https://abc.supabase.co/rest/v1/aquatic_toxicity');
  });

  it('sends nothing for an empty list', async () => {
    const fetchFn = fakeFetch();
    expect(await upsertRows(target(fetchFn), 'aquatic_toxicity', [])).toBe(0);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('stops at the first failing batch and reports the status, without the key', async () => {
    let calls = 0;
    const fetchFn = fakeFetch(() =>
      ++calls === 2 ? { ok: false, status: 400, text: async () => 'bad row' } : ok(),
    );
    const failure = upsertRows(target(fetchFn), 'aquatic_toxicity', rows, 2);
    await expect(failure).rejects.toThrow(/aquatic_toxicity.*400.*bad row/);
    await failure.catch((error: Error) => expect(error.message).not.toContain(SECRET));
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('refuses a table it was not built for', async () => {
    await expect(upsertRows(target(fakeFetch()), 'ingredients' as never, rows)).rejects.toThrow(/table/i);
  });

  it('refuses a project URL that is not https', async () => {
    await expect(
      upsertRows(target(fakeFetch(), 'http://abc.supabase.co'), 'aquatic_toxicity', rows),
    ).rejects.toThrow(/https/);
  });
});
