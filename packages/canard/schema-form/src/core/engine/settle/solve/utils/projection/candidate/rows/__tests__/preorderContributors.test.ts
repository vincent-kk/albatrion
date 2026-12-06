import { expect, it } from 'vitest';

import { PreorderContributors } from '../PreorderContributors';

/**
 * Seal a predecessor from one contribution per position.
 * @param facts - Key, value and preference at positions 0, 1, 2 and so on
 * @returns The finished predecessor.
 */
function seal(facts: readonly (readonly [string, number, boolean])[]): PreorderContributors<number> {
  const map = new PreorderContributors<number>();
  for (const [key, value, preferred] of facts) {
    map.enter();
    map.set(key, value, preferred);
  }
  return map.finish();
}

it('counts no key after withdrawing the only occurrence of a sealed version', () => {
  const previous = seal([['a', 1, true]]);
  previous.withdraw('a');
  expect(previous.size).toBe(0);
  expect(previous.has('a')).toBe(false);
  expect([...previous.keys()]).toEqual([]);
});

it('does not resurrect a withdrawn key through a successor forwarding its interval', () => {
  const previous = seal([['a', 1, true], ['b', 2, true]]);
  previous.withdraw('a');
  const next = new PreorderContributors(previous);
  next.advanceFrom(0, 2);
  next.finish();
  expect([...next.keys()]).toEqual(['b']);
  expect(next.has('a')).toBe(false);
  expect(next.size).toBe(1);
});

it('orders a fresh occurrence between two forwarded occurrences of one key', () => {
  const previous = seal([['k', 1, true], ['x', 0, true], ['k', 2, true]]);
  const next = new PreorderContributors(previous);
  next.advanceFrom(0, 1);
  next.enter();
  next.set('k', 3, true);
  next.advanceFrom(2, 1);
  next.finish();
  expect(next.get('k')).toBe(2);
  expect([...next.entries()]).toEqual([['k', 2]]);
});

it('refuses to forward a predecessor interval that overlaps one already forwarded', () => {
  const previous = seal([['a', 1, true], ['b', 2, true], ['c', 3, true]]);
  const next = new PreorderContributors(previous);
  next.advanceFrom(0, 2);
  expect(() => next.advanceFrom(1, 2)).toThrow();
});

it('forwards a gap without placing predecessor occurrences when the channel is not kept', () => {
  const previous = seal([['a', 1, true], ['b', 2, true]]);
  const next = new PreorderContributors(previous);
  next.advanceFrom(0, 1, false);
  next.advanceFrom(1, 1, false);
  next.finish();
  expect([...next.keys()]).toEqual([]);
});
