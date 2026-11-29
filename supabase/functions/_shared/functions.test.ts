import { describeFunctions } from './functions.ts';

describe('describeFunctions', () => {
  it('calls an ingredient that does the product’s main job active, and says what it does', () => {
    expect(describeFunctions(['uv-absorber', 'uv-filter'])).toEqual({
      kind: 'active',
      purpose: 'UV absorber, UV filter',
    });
  });

  it.each([
    'uv-filter',
    'uv-absorber',
    'antimicrobial',
    'antidandruff',
    'antiseborrhoeic',
    'antiplaque',
    'antiperspirant',
  ])('treats %s as an active function', (id) => {
    expect(describeFunctions([id]).kind).toBe('active');
  });

  it.each(['preservative', 'solvent', 'humectant', 'emollient', 'perfuming', 'surfactant'])(
    'treats %s on its own as inactive',
    (id) => {
      expect(describeFunctions([id]).kind).toBe('inactive');
    },
  );

  it('is active as soon as any one function is an active one', () => {
    expect(describeFunctions(['solvent', 'uv-filter']).kind).toBe('active');
  });

  it('puts the active functions first in the purpose', () => {
    expect(describeFunctions(['humectant', 'antimicrobial']).purpose).toBe('Antimicrobial, humectant');
  });

  it('writes hyphenated ids as plain words', () => {
    expect(describeFunctions(['skin-conditioning', 'film-forming']).purpose).toBe(
      'Skin conditioning, film forming',
    );
  });

  it('keeps the purpose short by naming at most three functions', () => {
    const purpose = describeFunctions(['solvent', 'humectant', 'emollient', 'masking', 'bulking']).purpose;
    expect(purpose.split(', ')).toHaveLength(3);
  });

  it('ignores the "not-reported" placeholder', () => {
    expect(describeFunctions(['not-reported', 'solvent'])).toEqual({
      kind: 'inactive',
      purpose: 'Solvent',
    });
  });

  it.each([undefined, [], ['not-reported']])(
    'falls back to a generic description when there are no usable functions (%p)',
    (input) => {
      expect(describeFunctions(input)).toEqual({ kind: 'inactive', purpose: 'Cosmetic ingredient' });
    },
  );
});
