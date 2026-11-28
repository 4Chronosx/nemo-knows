export interface SampleLabel {
  name: string;
  ingredients: string;
}

/** Example ingredient lists, ported from the HTML prototype. */
export const SAMPLE_LABELS: SampleLabel[] = [
  {
    name: 'Sample Sunscreen A (chemical SPF 50)',
    ingredients:
      'Active ingredients: Oxybenzone 6%, Octinoxate 7.5%, Octocrylene 4%, Avobenzone 3%. Inactive: Water, Dimethicone, Fragrance, Methylparaben, Phenoxyethanol, Glycerin, Tocopherol, BHT',
  },
  {
    name: 'Sample Sunscreen B (mineral SPF 30)',
    ingredients:
      'Zinc Oxide 20%, Water, Caprylic/Capric Triglyceride, Glycerin, Cetyl Alcohol, Aloe Barbadensis Leaf Juice, Tocopherol, Jojoba Seed Oil',
  },
  {
    name: 'Sample Scrub Body Wash',
    ingredients:
      'Water, Sodium Laureth Sulfate, Cocamidopropyl Betaine, Polyethylene, Fragrance, Triclosan, EDTA, Glycerin, Propylparaben',
  },
];
