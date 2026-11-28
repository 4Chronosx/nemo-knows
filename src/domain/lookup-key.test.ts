import { lookupKey as serverLookupKey } from '../../supabase/functions/_shared/lookup-key.ts';
import { lookupKey } from './lookup-key';

const names = [
  'Niacinamide',
  '  Hyaluronic   Acid ',
  'PEG-8',
  'Tocopheryl\tAcetate',
  'Sodium\nLauryl Sulfate',
  '',
  '   ',
];

describe('lookupKey', () => {
  it('lowercases, trims and collapses whitespace', () => {
    expect(lookupKey('  Hyaluronic   ACID\t')).toBe('hyaluronic acid');
  });

  it.each(names)('matches the Edge Function for %j', (name) => {
    expect(serverLookupKey(name)).toBe(lookupKey(name));
  });
});
