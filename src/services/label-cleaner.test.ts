import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { type CleanDeps, cleanLabelText, MAX_SCAN_TEXT } from './label-cleaner';

function deps(overrides: Partial<CleanDeps> = {}): CleanDeps & {
  invoke: jest.Mock;
  ensureSession: jest.Mock;
} {
  return {
    ensureSession: jest.fn(async () => 'ok'),
    invoke: jest.fn(async () => ({
      data: { found: true, text: 'Inactive ingredients: Water, Glycerin' },
      error: null,
    })),
    ...overrides,
  } as CleanDeps & { invoke: jest.Mock; ensureSession: jest.Mock };
}

describe('cleanLabelText', () => {
  it('returns the cleaned list the backend sends back', async () => {
    const outcome = await cleanLabelText('0xybenzone...', deps());
    expect(outcome).toEqual({ status: 'cleaned', text: 'Inactive ingredients: Water, Glycerin' });
  });

  it('sends only the text, trimmed and cut to the limit', async () => {
    const d = deps();
    await cleanLabelText(`  ${'a'.repeat(MAX_SCAN_TEXT + 50)}  `, d);
    expect(d.invoke).toHaveBeenCalledWith('a'.repeat(MAX_SCAN_TEXT));
  });

  it('says no ingredients, without calling the backend, for blank text', async () => {
    const d = deps();
    expect(await cleanLabelText('  \n ', d)).toEqual({ status: 'no_ingredients' });
    expect(d.ensureSession).not.toHaveBeenCalled();
    expect(d.invoke).not.toHaveBeenCalled();
  });

  it('says no ingredients when the backend found no ingredient list', async () => {
    const d = deps({ invoke: jest.fn(async () => ({ data: { found: false }, error: null })) });
    expect(await cleanLabelText('Net wt 50 ml', d)).toEqual({ status: 'no_ingredients' });
  });

  it.each([
    ['sign-in is offline', 'offline', { status: 'offline' }],
    ['sign-in fails', 'failed', { status: 'failed' }],
  ] as const)('stops before calling the backend when %s', async (_label, session, expected) => {
    const d = deps({ ensureSession: jest.fn(async () => session) });
    expect(await cleanLabelText('Water', d)).toEqual(expected);
    expect(d.invoke).not.toHaveBeenCalled();
  });

  it('reports offline when the request never reached the server', async () => {
    const d = deps({
      invoke: jest.fn(async () => ({ data: null, error: new FunctionsFetchError({}) })),
    });
    expect(await cleanLabelText('Water', d)).toEqual({ status: 'offline' });
  });

  it('reports rate limited on a 429', async () => {
    const d = deps({
      invoke: jest.fn(async () => ({
        data: null,
        error: new FunctionsHttpError({ status: 429 }),
      })),
    });
    expect(await cleanLabelText('Water', d)).toEqual({ status: 'rate_limited' });
  });

  it.each([
    ['another HTTP error', new FunctionsHttpError({ status: 502 })],
    ['an unknown error', new Error('boom')],
  ])('reports failed on %s', async (_label, error) => {
    const d = deps({ invoke: jest.fn(async () => ({ data: null, error })) });
    expect(await cleanLabelText('Water', d)).toEqual({ status: 'failed' });
  });

  it('reports failed when the call throws', async () => {
    const d = deps({
      invoke: jest.fn(async () => {
        throw new Error('boom');
      }),
    });
    expect(await cleanLabelText('Water', d)).toEqual({ status: 'failed' });
  });

  it.each([
    ['nothing', null],
    ['a string', 'ok'],
    ['found without text', { found: true }],
    ['found with blank text', { found: true, text: '  ' }],
    ['found with a non-string text', { found: true, text: 5 }],
    ['no found flag', { text: 'Water' }],
  ])('reports failed when the backend sends %s', async (_label, data) => {
    const d = deps({ invoke: jest.fn(async () => ({ data, error: null })) });
    expect(await cleanLabelText('Water', d)).toEqual({ status: 'failed' });
  });
});
