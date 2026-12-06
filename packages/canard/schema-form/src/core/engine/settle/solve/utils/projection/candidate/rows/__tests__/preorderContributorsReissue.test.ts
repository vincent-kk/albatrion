import { expect, it } from 'vitest';

import { PreorderContributors } from '../PreorderContributors';
import { readCanonicalViolations } from './fixtures/readCanonicalViolations';

/**
 * Seal a version with one handle per key, one key per position.
 * @param keys - Key at positions 0, 1, 2 and so on
 * @returns The finished version.
 */
function seal(keys: readonly string[]): PreorderContributors<number> {
  const map = new PreorderContributors<number>();
  keys.forEach((key, value) => {
    map.enter();
    map.set(key, value);
  });
  return map.finish();
}

it('reuses in the same Solve the id a tail overwrite freed, without two handles sharing an id', () => {
  const next = new PreorderContributors(seal(['a', 'b']));
  next.advanceFrom(0, 2);
  next.enter();
  next.set('x', 1);
  const freed = next.readWinner('x')!.id;
  next.set('y', 2);
  next.enter();
  next.set('z', 3);
  next.finish();
  expect(next.readWinner('z')!.id).toBe(freed);
  const ids = [...next.claims()].map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
  expect([...next.entries()]).toEqual([['a', 0], ['b', 1], ['y', 2], ['z', 3]]);
  expect(readCanonicalViolations(next)).toEqual([]);
});

it('reads a contribution of an earlier version as absent where its id is reissued', () => {
  const first = seal(['a']);
  const stale = first.readWinner('a')!;
  const second = new PreorderContributors(first);
  second.enter();
  second.set('b', 9);
  second.finish();
  const third = new PreorderContributors(second);
  third.enter();
  third.set('c', 7);
  third.finish();
  expect(third.readPosition(stale)).toBeUndefined();
  expect(first.readPosition(stale)).toBe(0);
});
