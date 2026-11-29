import notFound from '../fixtures/pubchem-not-found.json';
import octinoxate from '../fixtures/pubchem-octinoxate.json';
import oxybenzone from '../fixtures/pubchem-oxybenzone.json';
import { fetchPubchemChemical, parsePubchemSynonyms } from './pubchem.ts';

const body = (cid: number, synonyms: string[]) => ({
  InformationList: { Information: [{ CID: cid, Synonym: synonyms }] },
});

describe('parsePubchemSynonyms', () => {
  it('reads the compound id and CAS number from a recorded response', () => {
    expect(parsePubchemSynonyms(oxybenzone, 'oxybenzone')).toEqual({
      cid: 4632,
      cas: ['131-57-7'],
    });
  });

  it('returns every CAS number a compound is listed under', () => {
    const chemical = parsePubchemSynonyms(octinoxate, 'Octinoxate');
    expect(chemical?.cas.slice().sort()).toEqual(['5466-77-3', '83834-59-7']);
  });

  it('treats an unknown name as no chemical identity, not as a failure', () => {
    expect(parsePubchemSynonyms(notFound, 'hyaluronic acid')).toBeNull();
  });

  it('accepts any of the compound’s own names, ignoring case and punctuation', () => {
    expect(parsePubchemSynonyms(oxybenzone, 'BENZOPHENONE 3')).toMatchObject({ cid: 4632 });
  });

  it('refuses a compound that does not list the name asked for', () => {
    expect(parsePubchemSynonyms(oxybenzone, 'octinoxate')).toBeNull();
  });

  it('ignores numbers that look like CAS numbers but fail the check digit', () => {
    const chemical = parsePubchemSynonyms(body(1, ['thing', '131-57-8', '50-00-0']), 'thing');
    expect(chemical?.cas).toEqual(['50-00-0']);
  });

  it('gives an empty CAS list for a compound without one', () => {
    expect(parsePubchemSynonyms(body(2, ['thing']), 'thing')).toEqual({ cid: 2, cas: [] });
  });

  it('treats several matching compounds as no identity rather than guessing', () => {
    const two = {
      InformationList: {
        Information: [
          { CID: 1, Synonym: ['thing'] },
          { CID: 2, Synonym: ['thing'] },
        ],
      },
    };
    expect(parsePubchemSynonyms(two, 'thing')).toBeNull();
  });

  it('throws on a server fault other than not-found, so the failure is not mistaken for "no data"', () => {
    const busy = { Fault: { Code: 'PUGREST.ServerBusy', Message: 'Too many requests' } };
    expect(() => parsePubchemSynonyms(busy, 'thing')).toThrow(/ServerBusy/);
  });

  it.each([null, 'text', 42, [], {}, { InformationList: {} }])(
    'throws on an unexpected response: %p',
    (bad) => {
      expect(() => parsePubchemSynonyms(bad, 'thing')).toThrow();
    },
  );
});

describe('fetchPubchemChemical', () => {
  const reply = (status: number, json: unknown) =>
    jest.fn(async (_url: string) => ({
      status,
      ok: status >= 200 && status < 300,
      json: async () => json,
    }));

  it('asks PubChem for the name’s synonyms and returns what it finds', async () => {
    const fetchFn = reply(200, oxybenzone);
    const chemical = await fetchPubchemChemical('oxybenzone', fetchFn as never);
    expect(chemical).toEqual({ cid: 4632, cas: ['131-57-7'] });
    expect(fetchFn.mock.calls[0][0]).toBe(
      'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/oxybenzone/synonyms/JSON',
    );
  });

  it('encodes the name so it can never change the shape of the URL', async () => {
    const fetchFn = reply(404, notFound);
    await fetchPubchemChemical('a/b?c d#e', fetchFn as never);
    expect(fetchFn.mock.calls[0][0]).toBe(
      'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/a%2Fb%3Fc%20d%23e/synonyms/JSON',
    );
  });

  it('returns null for a 404, which PubChem uses for an unknown name', async () => {
    expect(await fetchPubchemChemical('nothing', reply(404, notFound) as never)).toBeNull();
  });

  it.each([500, 503, 429])('throws on HTTP %s so the outage is not cached as "no data"', async (status) => {
    await expect(fetchPubchemChemical('x', reply(status, {}) as never)).rejects.toThrow(String(status));
  });

  it('lets a network error through', async () => {
    const fetchFn = jest.fn(async () => {
      throw new Error('offline');
    });
    await expect(fetchPubchemChemical('x', fetchFn as never)).rejects.toThrow('offline');
  });
});
