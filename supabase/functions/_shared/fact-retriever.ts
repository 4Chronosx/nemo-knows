import { SEA_GROUP_IDS } from './estimate.ts';
import type { FactSheet } from './facts.ts';
import { matchKey } from './match-key.ts';
import { findRegulations, REGULATIONS, type RegulationEntry } from './regulations.ts';
import type { SeaGroupId } from './sea-groups.ts';
import type { PubchemChemical } from './sources/pubchem.ts';

/** The names stored with each rating, so a rating can be traced to where its facts came from. */
export const SOURCE_NAMES = {
  pubchem: 'PubChem',
  functions: 'Open Beauty Facts (CosIng)',
  toxicity: 'EPA ECOTOX',
  regulations: 'Regulation list',
} as const;

/** A row of public.ingredient_functions. */
export interface FunctionRecord {
  id: string;
  /** matchKey() forms of the ingredient's names. */
  names: string[];
  cas: string[];
  functions: string[];
}

/** A row of public.aquatic_toxicity. */
export interface ToxicityRecord {
  cas: string;
  name: string;
  lowestMgPerL: number;
  medianMgPerL: number;
  results: number;
  /** The sea-life groups whose own median result is in the moderate range or worse. */
  seaGroups: SeaGroupId[];
}

/**
 * The outside world the retriever needs. Each function throws on failure and returns
 * "nothing" (null or an empty list) when the source simply has no data, so an outage
 * is never mistaken for an ingredient the source doesn't know.
 */
export interface FactDeps {
  /** PubChem: the chemical this name identifies, or null when there is no usable identity. */
  resolveChemical(name: string): Promise<PubchemChemical | null>;
  /** Function-table rows whose names or CAS numbers overlap the given ones. */
  findFunctions(names: string[], cas: string[]): Promise<FunctionRecord[]>;
  /** Toxicity-table rows for these CAS numbers. */
  findToxicity(cas: string[]): Promise<ToxicityRecord[]>;
}

export interface RetrievedFacts {
  facts: FactSheet;
  /** Sources that errored. Their data is missing, which is not the same as "no data exists". */
  failedSources: string[];
}

/** The function row that best matches: by name first, then by CAS number; ties go to the lower id. */
function chooseFunctionRow(
  rows: readonly FunctionRecord[],
  nameKey: string,
  cas: readonly string[],
): FunctionRecord | undefined {
  const score = (row: FunctionRecord) =>
    (row.names.includes(nameKey) ? 2 : 0) + (row.cas.some((c) => cas.includes(c)) ? 1 : 0);
  return rows
    .filter((row) => score(row) > 0)
    .sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];
}

/** The toxicity row with the most results; ties go to the lower (more cautious) value. */
function chooseToxicityRow(rows: readonly ToxicityRecord[]): ToxicityRecord | undefined {
  return [...rows].sort(
    (a, b) =>
      b.results - a.results ||
      a.lowestMgPerL - b.lowestMgPerL ||
      (a.cas < b.cas ? -1 : a.cas > b.cas ? 1 : 0),
  )[0];
}

/**
 * Gathers what the public sources say about an ingredient. PubChem goes first because
 * its CAS numbers key the toxicity lookup. A source that fails is left out and named in
 * `failedSources` instead of failing the whole retrieval.
 */
export async function retrieveFacts(
  name: string,
  deps: FactDeps,
  regulations: readonly RegulationEntry[] = REGULATIONS,
): Promise<RetrievedFacts> {
  const failedSources: string[] = [];
  const nameKey = matchKey(name);

  let chemical: PubchemChemical | null = null;
  try {
    chemical = await deps.resolveChemical(name);
  } catch {
    failedSources.push(SOURCE_NAMES.pubchem);
  }
  const cas = chemical?.cas ?? [];

  const [functionResult, toxicityResult] = await Promise.allSettled([
    deps.findFunctions([nameKey], cas),
    cas.length > 0 ? deps.findToxicity(cas) : Promise.resolve([] as ToxicityRecord[]),
  ]);
  if (functionResult.status === 'rejected') failedSources.push(SOURCE_NAMES.functions);
  if (toxicityResult.status === 'rejected') failedSources.push(SOURCE_NAMES.toxicity);

  const functionRow =
    functionResult.status === 'fulfilled'
      ? chooseFunctionRow(functionResult.value, nameKey, cas)
      : undefined;
  const toxicityRow =
    toxicityResult.status === 'fulfilled' ? chooseToxicityRow(toxicityResult.value) : undefined;
  const hits = findRegulations([name, ...(functionRow?.names ?? [])], regulations);

  const facts: FactSheet = { sources: [] };
  if (chemical) facts.sources.push(SOURCE_NAMES.pubchem);
  if (functionRow) {
    facts.cosmeticFunctions = functionRow.functions;
    facts.sources.push(SOURCE_NAMES.functions);
  }
  if (toxicityRow) {
    facts.aquaticToxicity = {
      lowestMgPerL: toxicityRow.lowestMgPerL,
      medianMgPerL: toxicityRow.medianMgPerL,
      results: toxicityRow.results,
    };
    facts.sources.push(SOURCE_NAMES.toxicity);
  }
  if (hits.length > 0) {
    facts.regulations = hits;
    facts.sources.push(SOURCE_NAMES.regulations);
  }

  // The sea life affected: what the chosen toxicity row is sensitive in, plus what a
  // regulation protects. Worked out here from data, in the app's order, never by the model.
  const named = new Set<SeaGroupId>([
    ...(toxicityRow?.seaGroups ?? []),
    ...hits.flatMap((hit) => hit.seaGroups ?? []),
  ]);
  const seaGroups = SEA_GROUP_IDS.filter((group) => named.has(group));
  if (seaGroups.length > 0) facts.seaGroups = seaGroups;

  return { facts, failedSources };
}
