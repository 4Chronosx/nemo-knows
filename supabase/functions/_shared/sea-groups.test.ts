import { seaGroupOf, type Taxon } from './sea-groups.ts';

const taxon = (
  kingdom: string,
  phylum = '',
  subphylum = '',
  superclass = '',
  className = '',
): Taxon => ({ kingdom, phylum, subphylum, superclass, class: className });

// The combinations below are real ones from the ECOTOX aquatic data.
describe('seaGroupOf', () => {
  it.each([
    ['ray-finned fish', taxon('Animalia', 'Chordata', 'Vertebrata', 'Osteichthyes', 'Actinopterygii')],
    ['bony fish listed without a class', taxon('Animalia', 'Chordata', 'Vertebrata', 'Osteichthyes')],
    ['lampreys', taxon('Animalia', 'Chordata', 'Vertebrata', 'Agnatha', 'Cephalaspidomorphi')],
  ])('puts %s in fish', (_label, t) => {
    expect(seaGroupOf(t)).toBe('fish');
  });

  it('puts corals and anemones in coral, but not hydroids', () => {
    expect(seaGroupOf(taxon('Animalia', 'Cnidaria', '', '', 'Anthozoa'))).toBe('coral');
    expect(seaGroupOf(taxon('Animalia', 'Cnidaria', '', '', 'Hydrozoa'))).toBeNull();
  });

  it.each(['Echinoidea', 'Asteroidea'])('puts echinoderms (%s) in urchin', (className) => {
    expect(seaGroupOf(taxon('Animalia', 'Echinodermata', 'Echinozoa', '', className))).toBe('urchin');
  });

  it.each(['Branchiopoda', 'Malacostraca', 'Maxillopoda', 'Ostracoda'])(
    'puts crustaceans (%s) with urchins, as the product groups them',
    (className) => {
      expect(seaGroupOf(taxon('Animalia', 'Arthropoda', 'Crustacea', '', className))).toBe('urchin');
    },
  );

  it('does not count insects or arachnids as crustaceans', () => {
    expect(seaGroupOf(taxon('Animalia', 'Arthropoda', 'Hexapoda', '', 'Insecta'))).toBeNull();
    expect(seaGroupOf(taxon('Animalia', 'Arthropoda', 'Chelicerata', '', 'Arachnida'))).toBeNull();
  });

  it.each(['Bivalvia', 'Gastropoda'])('puts molluscs (%s) in shellfish', (className) => {
    expect(seaGroupOf(taxon('Animalia', 'Mollusca', '', '', className))).toBe('shellfish');
  });

  it.each([
    ['green algae', taxon('Plantae', 'Chlorophyta', '', '', 'Chlorophyceae')],
    ['red algae', taxon('Plantae', 'Rhodophycota', '', '', 'Rhodophyceae')],
    ['diatoms', taxon('Chromista', 'Bacillariophyta', '', '', 'Bacillariophyceae')],
    ['kelp', taxon('Chromista', 'Phaeophyta', '', '', 'Phaeophyceae')],
    ['dinoflagellates', taxon('Chromista', 'Pyrrophycophyta', '', '', 'Dinophyceae')],
    ['cyanobacteria', taxon('Monera', 'Cyanophycota', '', '', 'Cyanophyceae')],
  ])('puts %s in algae', (_label, t) => {
    expect(seaGroupOf(t)).toBe('algae');
  });

  it('puts turtles and mammals in mammal (dolphins, turtles and the food chain)', () => {
    expect(seaGroupOf(taxon('Animalia', 'Chordata', 'Vertebrata', '', 'Reptilia'))).toBe('mammal');
    expect(seaGroupOf(taxon('Animalia', 'Chordata', 'Vertebrata', '', 'Mammalia'))).toBe('mammal');
  });

  it.each([
    ['amphibians', taxon('Animalia', 'Chordata', 'Vertebrata', '', 'Amphibia')],
    ['flowering plants', taxon('Plantae', 'Magnoliophyta', '', '', 'Liliopsida')],
    ['plants with no phylum', taxon('Plantae')],
    ['whole communities', taxon('Community')],
    ['rotifers', taxon('Animalia', 'Rotifera', '', '', 'Monogononta')],
    ['annelid worms', taxon('Animalia', 'Annelida', '', '', 'Oligochaeta')],
    ['no taxonomy at all', taxon('')],
  ])('leaves %s without a group', (_label, t) => {
    expect(seaGroupOf(t)).toBeNull();
  });

  it('ignores case and surrounding spaces', () => {
    expect(seaGroupOf(taxon(' animalia ', ' MOLLUSCA ', '', '', 'bivalvia'))).toBe('shellfish');
  });
});
