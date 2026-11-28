import { parseIngredient } from './parse-ingredient';

const wire = {
  id: 'niacinamide',
  name: 'Niacinamide',
  aliases: ['niacinamide'],
  kind: 'inactive',
  purpose: 'Skin-conditioning vitamin',
  concern: 'low',
  seaGroups: ['fish'],
  note: 'Not known to harm sea life.',
  estimated: true,
};

describe('parseIngredient', () => {
  it('accepts what the Edge Function sends', () => {
    expect(parseIngredient(wire)).toEqual(wire);
  });

  it('drops sea groups the app has no tile for', () => {
    expect(parseIngredient({ ...wire, seaGroups: ['fish', 'dragons'] })?.seaGroups).toEqual(['fish']);
  });

  it('treats a missing estimated flag as not an estimate', () => {
    expect(parseIngredient({ ...wire, estimated: undefined })?.estimated).toBe(false);
  });

  it.each([
    ['null', null],
    ['a string', 'niacinamide'],
    ['an unknown concern', { ...wire, concern: 'severe' }],
    ['an unknown kind', { ...wire, kind: 'maybe' }],
    ['a missing name', { ...wire, name: undefined }],
    ['sea groups that are not a list', { ...wire, seaGroups: 'fish' }],
  ])('rejects %s', (_label, input) => {
    expect(parseIngredient(input)).toBeNull();
  });
});
