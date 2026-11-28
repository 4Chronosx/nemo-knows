import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { INGREDIENTS } from '../src/domain/ingredients-db';
import { lookupKey } from '../src/domain/lookup-key';
import { buildSeedSql } from './seed-sql';

const MIGRATION = join(__dirname, '../supabase/migrations/20261128120100_seed_ingredients.sql');

describe('seed migration', () => {
  it('is in sync with src/domain/ingredients-db.ts', () => {
    const expected = buildSeedSql(INGREDIENTS);
    // After changing the seed, add a NEW migration instead of editing this one; to
    // (re)generate this first one while it is unreleased: UPDATE_SEED=1 npx jest scripts
    if (process.env.UPDATE_SEED === '1') writeFileSync(MIGRATION, expected);
    expect(existsSync(MIGRATION)).toBe(true);
    // Git may check the file out with CRLF on Windows; the content is what matters.
    expect(readFileSync(MIGRATION, 'utf8').replace(/\r\n/g, '\n')).toBe(expected);
  });

  it('gives every seed ingredient its own id and lookup key', () => {
    expect(new Set(INGREDIENTS.map((i) => i.id)).size).toBe(INGREDIENTS.length);
    expect(new Set(INGREDIENTS.map((i) => lookupKey(i.name))).size).toBe(INGREDIENTS.length);
  });
});

describe('buildSeedSql', () => {
  const sample = {
    id: 'o-brien',
    name: "O'Brien Oil",
    aliases: ["o'brien oil"],
    kind: 'inactive' as const,
    purpose: "It's an oil",
    concern: 'low' as const,
    seaGroups: [],
    note: 'Fine.',
  };

  it('escapes single quotes so a note can never break out of its string', () => {
    const sql = buildSeedSql([sample]);
    expect(sql).toContain("'O''Brien Oil'");
    expect(sql).toContain("array['o''brien oil']::text[]");
  });

  it('marks every row as seed data with no external sources', () => {
    const sql = buildSeedSql([sample]);
    expect(sql).toContain("array[]::text[], 'seed')");
  });

  it('is safe to run twice', () => {
    expect(buildSeedSql([sample])).toMatch(/on conflict \(id\) do nothing;\n$/);
  });
});
