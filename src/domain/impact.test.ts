import { SAMPLE_LABELS } from '../data/samples';
import { analyzeLabel } from './analyze';
import { groupImpact } from './impact';
import { INGREDIENTS } from './ingredients-db';
import { SEA_GROUP_ORDER, SEA_GROUPS } from './sea-groups';
import type { Concern, Ingredient, RatedIngredient, SeaGroupId } from './types';

function rated(
  id: string,
  concern: Concern,
  seaGroups: SeaGroupId[],
  extra: Partial<Ingredient> = {},
): RatedIngredient {
  return {
    kind: 'inactive',
    position: 0,
    ingredient: {
      id,
      name: id,
      aliases: [],
      kind: 'inactive',
      purpose: '',
      concern,
      seaGroups,
      note: '',
      ...extra,
    },
  };
}

const summary = (groups: ReturnType<typeof groupImpact>) =>
  groups.map((g) => [g.id, g.ingredients.map((r) => r.ingredient.id)]);

describe('groupImpact', () => {
  it('collects the ingredients that affect each group', () => {
    const groups = groupImpact([
      rated('a', 'high', ['coral', 'fish']),
      rated('b', 'moderate', ['fish']),
    ]);
    expect(summary(groups)).toEqual([
      ['fish', ['a', 'b']],
      ['coral', ['a']],
    ]);
  });

  it('lists an ingredient under every group it affects', () => {
    const groups = groupImpact([rated('a', 'high', ['coral', 'fish', 'people'])]);
    expect(groups.map((g) => g.id).sort()).toEqual(['coral', 'fish', 'people']);
  });

  it('puts the group with the most ingredients first', () => {
    const groups = groupImpact([
      rated('a', 'high', ['algae', 'urchin']),
      rated('b', 'high', ['urchin']),
      rated('c', 'moderate', ['urchin', 'mammal']),
      rated('d', 'moderate', ['mammal']),
    ]);
    expect(groups.map((g) => [g.id, g.ingredients.length])).toEqual([
      ['urchin', 3],
      ['mammal', 2],
      ['algae', 1],
    ]);
  });

  it('breaks ties in a fixed order, so the row never shuffles', () => {
    const groups = groupImpact([rated('a', 'high', ['people', 'mammal', 'algae', 'fish', 'coral'])]);
    expect(groups.map((g) => g.id)).toEqual(['coral', 'fish', 'algae', 'mammal', 'people']);
  });

  it('keeps the order the ingredients were given in within a group', () => {
    const groups = groupImpact([
      rated('first', 'high', ['fish']),
      rated('second', 'moderate', ['fish']),
      rated('third', 'moderate', ['fish']),
    ]);
    expect(summary(groups)).toEqual([['fish', ['first', 'second', 'third']]]);
  });

  it('counts an ingredient once even if it lists a group twice', () => {
    const groups = groupImpact([rated('a', 'high', ['coral', 'coral'])]);
    expect(summary(groups)).toEqual([['coral', ['a']]]);
  });

  describe('what does not count', () => {
    it('leaves out low-concern ingredients, so a good product is not flagged', () => {
      expect(groupImpact([rated('a', 'low', ['algae', 'urchin'])])).toEqual([]);
    });

    it('still counts the other ingredients of a label that has low ones', () => {
      const groups = groupImpact([
        rated('low', 'low', ['algae']),
        rated('mod', 'moderate', ['fish']),
      ]);
      expect(summary(groups)).toEqual([['fish', ['mod']]]);
    });

    it('ignores ingredients that affect no group', () => {
      expect(groupImpact([rated('a', 'high', [])])).toEqual([]);
    });

    it('is empty when there is nothing', () => {
      expect(groupImpact([])).toEqual([]);
    });
  });

  it('counts ratings that are estimates, because they are still ratings', () => {
    const groups = groupImpact([rated('guess', 'moderate', ['shellfish'], { estimated: true })]);
    expect(summary(groups)).toEqual([['shellfish', ['guess']]]);
  });

  describe('ingredients that are not rated yet', () => {
    const label = 'Water, Hyaluronic Acid, Oxybenzone';
    const looked: Ingredient = {
      id: 'hyaluronic-acid',
      name: 'Hyaluronic Acid',
      aliases: [],
      kind: 'inactive',
      purpose: 'Looked up',
      concern: 'moderate',
      seaGroups: ['shellfish'],
      note: 'A best guess.',
      estimated: true,
    };

    it('never count: only what has a rating feeds the groups', () => {
      const analysis = analyzeLabel(label);
      expect(analysis.unknown).toEqual(['Hyaluronic Acid']);
      const groups = groupImpact(analysis.rated);
      const everyone = groups.flatMap((g) => g.ingredients.map((r) => r.ingredient.id));
      expect(everyone).not.toContain('hyaluronic-acid');
      expect(groups.map((g) => g.id)).not.toContain('shellfish');
      expect(everyone.every((id) => id === 'oxybenzone')).toBe(true);
    });

    it('join the groups once they have been rated', () => {
      const analysis = analyzeLabel(label, undefined, new Map([['hyaluronic acid', looked]]));
      const groups = groupImpact(analysis.rated);
      expect(groups.map((g) => g.id)).toContain('shellfish');
    });

    it('leave no groups when nothing on the label is rated', () => {
      expect(groupImpact(analyzeLabel('Hyaluronic Acid, Niacinamide').rated)).toEqual([]);
    });
  });

  describe('on the sample labels', () => {
    const [chemical, mineral, scrub] = SAMPLE_LABELS;
    const groupsOf = (text: string) => groupImpact(analyzeLabel(text).rated);

    it('finds nothing to flag on the mineral sunscreen', () => {
      expect(groupsOf(mineral.ingredients)).toEqual([]);
    });

    it('finds fish most affected by the chemical sunscreen', () => {
      const groups = groupsOf(chemical.ingredients);
      expect(groups[0].id).toBe('fish');
      expect(groups.map((g) => g.id)).toContain('coral');
    });

    it.each([chemical, scrub])('sorts $name by how many ingredients affect each group', (label) => {
      const counts = groupsOf(label.ingredients).map((g) => g.ingredients.length);
      expect(counts.length).toBeGreaterThan(0);
      expect(counts).toEqual([...counts].sort((a, b) => b - a));
    });
  });
});

describe('sea-life group copy', () => {
  it('has copy for every group, in a fixed order', () => {
    expect([...SEA_GROUP_ORDER].sort()).toEqual(Object.keys(SEA_GROUPS).sort());
  });

  it.each(SEA_GROUP_ORDER)('has a name, emoji and description for %s', (id) => {
    const { emoji, name, shortName, description } = SEA_GROUPS[id];
    for (const text of [emoji, name, shortName, description]) {
      expect(text.trim()).not.toBe('');
    }
  });

  it('covers every group the on-device ingredients mention', () => {
    const used = new Set(INGREDIENTS.flatMap((ingredient) => ingredient.seaGroups));
    for (const id of used) expect(SEA_GROUPS[id]).toBeDefined();
  });
});
