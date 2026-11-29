/** Sea-foam light palette, taken from the HTML prototype. Dark mode comes in a later slice. */
export const colors = {
  bg: '#E6F6FB',
  card: '#FFFFFF',
  ink: '#06303F',
  mute: '#4A6F7D',
  line: '#A9D3E2',
  sea: '#0B6E99',
  soft: '#D7EEF6',
  orange: '#FF7A1F',
  orangeInk: '#3A1500',
  orangeEdge: '#C75A0C',
  /** Dims the screen behind a bottom sheet. */
  scrim: 'rgba(6, 48, 63, 0.5)',
  concern: {
    high: { fg: '#B42318', bg: '#FDE8E6' },
    moderate: { fg: '#9A5B00', bg: '#FFF0D4' },
    low: { fg: '#18723F', bg: '#DFF5E8' },
  },
} as const;
