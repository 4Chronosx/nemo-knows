import type { Ingredient } from '@/domain/types';

import { type LookupFn, type LookupOutcome, resolveUnknowns } from './resolve-unknowns';

const ingredient = (id: string): Ingredient => ({
  id,
  name: id,
  aliases: [id],
  kind: 'inactive',
  purpose: '',
  concern: 'low',
  seaGroups: [],
  note: '',
  estimated: true,
});
const resolvedOutcome = (id: string): LookupOutcome => ({
  status: 'resolved',
  ingredient: ingredient(id),
});

const tick = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

/** A lookup the test settles by hand, so it can check what happens in between. */
function manualLookup() {
  const pending = new Map<string, (outcome: LookupOutcome) => void>();
  const calls: string[] = [];
  const lookup: LookupFn = (name) =>
    new Promise((resolve) => {
      calls.push(name);
      pending.set(name, resolve);
    });
  const settle = async (name: string, outcome: LookupOutcome) => {
    pending.get(name)?.(outcome);
    pending.delete(name);
    await tick();
  };
  return { lookup, calls, settle };
}

const record = () => {
  const events: [string, LookupOutcome['status'] | 'skipped'][] = [];
  const onOutcome = (key: string, outcome: { status: LookupOutcome['status'] | 'skipped' }) => {
    events.push([key, outcome.status]);
  };
  return { events, onOutcome };
};

describe('resolveUnknowns', () => {
  it('reports each name as soon as its own lookup finishes', async () => {
    const { lookup, settle } = manualLookup();
    const { events, onOutcome } = record();
    const done = resolveUnknowns(['Niacinamide', 'Retinol'], lookup, onOutcome, { concurrency: 2 });

    await settle('niacinamide', resolvedOutcome('niacinamide'));
    expect(events).toEqual([['niacinamide', 'resolved']]);

    await settle('retinol', { status: 'not_found' });
    await done;
    expect(events).toEqual([
      ['niacinamide', 'resolved'],
      ['retinol', 'not_found'],
    ]);
  });

  it('looks a name up once even when the label repeats it in different cases', async () => {
    const lookup = jest.fn<ReturnType<LookupFn>, Parameters<LookupFn>>(async () => ({
      status: 'not_found',
    }));
    await resolveUnknowns(['Retinol', 'RETINOL', '  retinol '], lookup, () => {});
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it('never runs more lookups at once than the concurrency limit', async () => {
    let running = 0;
    let peak = 0;
    const lookup: LookupFn = async () => {
      running++;
      peak = Math.max(peak, running);
      await tick();
      running--;
      return { status: 'not_found' };
    };
    const names = Array.from({ length: 10 }, (_, i) => `name ${i}`);
    await resolveUnknowns(names, lookup, () => {}, { concurrency: 3 });
    expect(peak).toBe(3);
  });

  it('stops calling the server once the phone is offline and marks the rest offline', async () => {
    const calls: string[] = [];
    const lookup: LookupFn = async (name) => {
      calls.push(name);
      return { status: 'offline' };
    };
    const { events, onOutcome } = record();
    await resolveUnknowns(['a', 'b', 'c', 'd'], lookup, onOutcome, { concurrency: 1 });
    expect(calls).toEqual(['a']);
    expect(events.map(([, status]) => status)).toEqual(['offline', 'offline', 'offline', 'offline']);
  });

  it('stops calling the server once rate limited and marks the rest rate limited', async () => {
    const calls: string[] = [];
    const lookup: LookupFn = async (name) => {
      calls.push(name);
      return name === 'a' ? resolvedOutcome('a') : { status: 'rate_limited' };
    };
    const { events, onOutcome } = record();
    await resolveUnknowns(['a', 'b', 'c', 'd'], lookup, onOutcome, { concurrency: 1 });
    expect(calls).toEqual(['a', 'b']);
    expect(events.map(([, status]) => status)).toEqual([
      'resolved',
      'rate_limited',
      'rate_limited',
      'rate_limited',
    ]);
  });

  it('treats a lookup that throws as failed and carries on with the others', async () => {
    const lookup: LookupFn = async (name) => {
      if (name === 'bad') throw new Error('boom');
      return resolvedOutcome(name);
    };
    const { events, onOutcome } = record();
    await resolveUnknowns(['bad', 'good'], lookup, onOutcome, { concurrency: 1 });
    expect(events).toEqual([
      ['bad', 'failed'],
      ['good', 'resolved'],
    ]);
  });

  it('skips names past the per-scan limit without looking them up', async () => {
    const calls: string[] = [];
    const lookup: LookupFn = async (name) => {
      calls.push(name);
      return { status: 'not_found' };
    };
    const { events, onOutcome } = record();
    await resolveUnknowns(['a', 'b', 'c', 'd'], lookup, onOutcome, { maxNames: 2, concurrency: 1 });
    expect(calls).toEqual(['a', 'b']);
    expect(events.filter(([, status]) => status === 'skipped').map(([key]) => key)).toEqual([
      'c',
      'd',
    ]);
  });

  it('reports nothing and starts nothing once aborted', async () => {
    const controller = new AbortController();
    const { lookup, calls, settle } = manualLookup();
    const { events, onOutcome } = record();
    const done = resolveUnknowns(['a', 'b', 'c'], lookup, onOutcome, {
      concurrency: 1,
      signal: controller.signal,
    });

    controller.abort();
    await settle('a', resolvedOutcome('a'));
    await done;

    expect(events).toEqual([]);
    expect(calls).toEqual(['a']);
  });

  it('does nothing for an empty list', async () => {
    const lookup = jest.fn<ReturnType<LookupFn>, Parameters<LookupFn>>();
    await resolveUnknowns([], lookup, () => {});
    expect(lookup).not.toHaveBeenCalled();
  });
});
