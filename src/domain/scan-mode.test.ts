import { initialScanMode, parseScanMode, SCAN_MODES } from './scan-mode';

describe('SCAN_MODES', () => {
  it('lists the three ways in, with barcode first because it is the default', () => {
    expect(SCAN_MODES).toEqual(['barcode', 'photo', 'type']);
  });
});

describe('parseScanMode', () => {
  it.each(SCAN_MODES)('accepts %s', (mode) => {
    expect(parseScanMode(mode)).toBe(mode);
  });

  it('takes the first value when the router gives a list', () => {
    expect(parseScanMode(['photo', 'type'])).toBe('photo');
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['an empty string', ''],
    ['an unknown mode', 'paste'],
    ['the wrong case', 'Photo'],
    ['a number', 1],
    ['an empty list', []],
    ['a list that starts with something unknown', ['paste', 'photo']],
  ])('gives null for %s', (_label, value) => {
    expect(parseScanMode(value)).toBeNull();
  });
});

describe('initialScanMode', () => {
  it('starts on barcode while the camera permission is still being checked', () => {
    expect(initialScanMode(null)).toBe('barcode');
  });

  it('starts on barcode when the camera can be used', () => {
    expect(initialScanMode({ granted: true, canAskAgain: true })).toBe('barcode');
  });

  it('starts on barcode when the permission has not been asked for yet, or was denied but can be asked again', () => {
    expect(initialScanMode({ granted: false, canAskAgain: true })).toBe('barcode');
  });

  it('starts on type when the camera is blocked for good, so the first screen is not a dead end', () => {
    expect(initialScanMode({ granted: false, canAskAgain: false })).toBe('type');
  });
});
