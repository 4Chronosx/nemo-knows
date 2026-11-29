import { recognizedLinesToText } from './recognized-text';

describe('recognizedLinesToText', () => {
  it('joins the recognised lines with line breaks, trimmed, skipping blank ones', () => {
    expect(
      recognizedLinesToText(['  Ingredients: Water,  ', '', '   ', 'Glycerin, Dimethicone']),
    ).toBe('Ingredients: Water,\nGlycerin, Dimethicone');
  });

  it('accepts a short list, since some products have only a few ingredients', () => {
    expect(recognizedLinesToText(['Water, Glycerin'])).toBe('Water, Glycerin');
  });

  it('counts letters in any script, not just English ones', () => {
    expect(recognizedLinesToText(['Aqua, Parfum, Étoile de mer'])).not.toBeNull();
  });

  it.each([
    ['nothing was recognised', []],
    ['only blank lines came back', ['', '   ']],
    ['only a few stray characters came back', ['|', '.. ', 'l1']],
    ['it is digits and symbols, such as a barcode number', ['5 012345 678900', '|| || |||']],
  ])('says the photo is unreadable when %s', (_label, lines) => {
    expect(recognizedLinesToText(lines)).toBeNull();
  });
});
