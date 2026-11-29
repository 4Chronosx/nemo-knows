import { findCasNumbers } from '../cas.ts';
import { matchKey } from '../match-key.ts';

/** A chemical PubChem identified for an ingredient name. */
export interface PubchemChemical {
  cid: number;
  /** Every valid CAS number PubChem lists for the compound (often more than one). */
  cas: string[];
}

/** The part of fetch() this module uses; the caller supplies one with its own timeout. */
export type HttpGet = (url: string) => Promise<{
  status: number;
  ok: boolean;
  json(): Promise<unknown>;
}>;

const BASE_URL = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name';

const unexpected = () => new Error('Unexpected PubChem response');

/**
 * Reads a PUG REST "synonyms" response for `name`.
 * Returns null when there is no usable chemical identity: PubChem doesn't know the
 * name, it matched more than one compound, or the compound doesn't list the name
 * among its own (PubChem's name search can land on a different compound entirely).
 * Throws on anything that is a failure rather than "no data", so an outage is never
 * mistaken for an ingredient PubChem simply doesn't have.
 */
export function parsePubchemSynonyms(body: unknown, name: string): PubchemChemical | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw unexpected();

  const fault = (body as { Fault?: { Code?: unknown } }).Fault;
  if (fault) {
    const code = typeof fault.Code === 'string' ? fault.Code : 'unknown';
    if (code === 'PUGREST.NotFound') return null;
    throw new Error(`PubChem fault: ${code}`);
  }

  const list = (body as { InformationList?: { Information?: unknown } }).InformationList
    ?.Information;
  if (!Array.isArray(list) || list.length === 0) throw unexpected();
  if (list.length > 1) return null;

  const entry = list[0] as { CID?: unknown; Synonym?: unknown };
  if (typeof entry.CID !== 'number' || !Array.isArray(entry.Synonym)) throw unexpected();
  const synonyms = entry.Synonym.filter((item): item is string => typeof item === 'string');

  const wanted = matchKey(name);
  if (!wanted || !synonyms.some((synonym) => matchKey(synonym) === wanted)) return null;
  return { cid: entry.CID, cas: findCasNumbers(synonyms) };
}

/** Looks an ingredient name up in PubChem. Null means no chemical identity; failures throw. */
export async function fetchPubchemChemical(
  name: string,
  get: HttpGet,
): Promise<PubchemChemical | null> {
  const response = await get(`${BASE_URL}/${encodeURIComponent(name)}/synonyms/JSON`);
  if (response.status === 404) return null; // PubChem's answer for a name it doesn't know
  if (!response.ok) throw new Error(`PubChem responded ${response.status}`);
  return parsePubchemSynonyms(await response.json(), name);
}
