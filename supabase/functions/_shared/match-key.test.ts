import { matchKey } from './match-key.ts';

describe('matchKey', () => {
  it.each([
    ['Benzophenone-3', 'benzophenone 3'],
    ['benzophenone-3', 'benzophenone 3'],
    ['ETHYLHEXYL  METHOXYCINNAMATE', 'ethylhexyl methoxycinnamate'],
    ['ethylhexyl-methoxycinnamate', 'ethylhexyl methoxycinnamate'],
    ['  PEG-8, Dimethicone ', 'peg 8 dimethicone'],
    ['Crème de Menthe', 'creme de menthe'],
  ])('turns "%s" into "%s"', (name, key) => {
    expect(matchKey(name)).toBe(key);
  });

  it('gives a label name and a taxonomy slug for the same ingredient the same key', () => {
    expect(matchKey('Sodium Laureth Sulfate')).toBe(matchKey('sodium-laureth-sulfate'));
  });

  it('returns an empty string when nothing is left to match on', () => {
    expect(matchKey('  -- , ')).toBe('');
  });
});
