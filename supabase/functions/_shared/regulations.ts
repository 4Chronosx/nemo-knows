import type { RegulationHit } from './facts.ts';
import { matchKey } from './match-key.ts';
import type { SeaGroupId } from './sea-groups.ts';

/** One restriction on one ingredient in one place, with where it came from. */
export interface RegulationEntry {
  /** Every name the ingredient goes by on a label (INCI name, common names). Case and spacing don't matter. */
  names: string[];
  /** Where the restriction applies, e.g. "Hawaii". */
  region: string;
  /** What is restricted there, in plain words. */
  summary: string;
  /** URL of the law or report this entry was written from. */
  source: string;
  /** The sea life the restriction is meant to protect, as that source describes it. */
  seaGroups: SeaGroupId[];
}

const OXYBENZONE = ['oxybenzone', 'benzophenone-3'];
const OCTINOXATE = ['octinoxate', 'ethylhexyl methoxycinnamate', 'octyl methoxycinnamate'];
const OCTOCRYLENE = ['octocrylene'];
const FOUR_MBC = ['4-methylbenzylidene camphor', '4-mbc'];
const TRICLOSAN = ['triclosan'];
const BUTYLPARABEN = ['butylparaben'];

const HAWAII = 'https://data.capitol.hawaii.gov/sessions/sessionlaws/Years/SLH2018/SLH2018_Act104.pdf';
const PALAU = 'https://www.rnz.co.nz/international/pacific-news/406565/palau-bans-toxic-sunscreens';
const THAILAND = 'https://www.bangkokpost.com/travel/2160047/coral-damaging-sunscreens-banned-in-marine-parks';

const hawaii = (names: string[]): RegulationEntry => ({
  names,
  region: 'Hawaii',
  summary: 'Selling sunscreen containing it without a prescription is banned (Act 104, from 2021).',
  source: HAWAII,
  // Act 104 is a reef law: it is aimed at coral bleaching and reef damage.
  seaGroups: ['coral'],
});
const palau = (names: string[]): RegulationEntry => ({
  names,
  region: 'Palau',
  summary: 'Sunscreen containing it is banned (Responsible Tourism Education Act, from 2020).',
  source: PALAU,
  // Reported as a ban on "reef-toxic" sunscreens.
  seaGroups: ['coral'],
});
const thailand = (names: string[]): RegulationEntry => ({
  names,
  region: 'Thailand',
  summary: 'Sunscreen containing it is banned in marine national parks (from 2021).',
  source: THAILAND,
  // Reported as a ban on "coral-damaging" sunscreens in marine parks.
  seaGroups: ['coral'],
});

/**
 * The hand-maintained list of sunscreen-ingredient restrictions. A match forces a
 * high rating, so an entry that is wrong or out of date misrates an ingredient:
 * add an entry only from a law or a report you have read, and keep its `source`.
 *
 * Hawaii is written from the statute itself. Palau and Thailand are written from
 * news reports and should be checked against the primary text. Palau's law lists
 * ten chemicals, but no source found names all ten, so only the five that
 * several outlets agree on are here (its parabens and phenoxyethanol are not).
 */
export const REGULATIONS: readonly RegulationEntry[] = [
  hawaii(OXYBENZONE),
  hawaii(OCTINOXATE),
  palau(OXYBENZONE),
  palau(OCTINOXATE),
  palau(OCTOCRYLENE),
  palau(FOUR_MBC),
  palau(TRICLOSAN),
  thailand(OXYBENZONE),
  thailand(OCTINOXATE),
  thailand(FOUR_MBC),
  thailand(BUTYLPARABEN),
];

/**
 * The regulations that apply to an ingredient known by any of `names`. A name
 * must match a listed name exactly once case, accents and punctuation are ignored
 * (see matchKey, so "benzophenone 3" matches "Benzophenone-3"); partial matches
 * would flag unrelated ingredients.
 */
export function findRegulations(
  names: string[],
  entries: readonly RegulationEntry[],
): RegulationHit[] {
  const wanted = new Set(names.map(matchKey).filter(Boolean));
  return entries
    .filter((entry) => entry.names.some((name) => wanted.has(matchKey(name))))
    .map(({ region, summary, seaGroups }) => ({ region, summary, seaGroups }));
}
