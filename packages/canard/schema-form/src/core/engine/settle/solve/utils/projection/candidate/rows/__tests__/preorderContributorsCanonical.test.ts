import { expect, it } from 'vitest';

import { PreorderContributors } from '../PreorderContributors';
import { readCanonicalViolations } from './fixtures/readCanonicalViolations';

/**
 * Seal a version with one handle per key, or a hole where the key is undefined.
 * @param keys - Key at positions 0, 1, 2 and so on; undefined leaves the position a hole
 * @returns The finished version.
 */
function seal(keys: readonly (string | undefined)[]): PreorderContributors<number> {
  const map = new PreorderContributors<number>();
  keys.forEach((key, value) => {
    map.enter();
    if (key !== undefined) map.set(key, value);
  });
  return map.finish();
}

/**
 * @param count - Number of positions
 * @returns Keys k0, k1, ... for that many positions.
 */
const distinct = (count: number) => Array.from({ length: count }, (_, index) => `k${index}`);

it('keeps a gap-leading shared piece linked inside when fresh handles precede it', () => {
  // The proof check's counterexample to exactness: position 0 is a hole, handles 0 to 3 follow.
  const previous = new PreorderContributors<number>();
  previous.enter();
  previous.enter();
  previous.set('a', 0);
  previous.enter();
  previous.set('b', 1);
  previous.enter();
  previous.set('c', 2);
  previous.enter();
  previous.set('d', 3);
  previous.finish();
  const claim = previous.readWinner('a')!;
  const next = new PreorderContributors(previous);
  next.enter();
  next.set('x', 10);
  next.enter();
  next.set('y', 11);
  next.enter();
  next.set('z', 12);
  next.advanceFrom(0, 5);
  next.finish();
  expect(next.readPosition(claim)).toBe(4);
  expect(readCanonicalViolations(next)).toEqual([]);
  expect(readCanonicalViolations(previous)).toEqual([]);
});

it('keeps the links of an interior branch lifted to the root', () => {
  // The proof check's counterexample to boundary sufficiency: a prefix piece whose branch becomes the root.
  const previous = seal(distinct(7));
  const next = new PreorderContributors(previous);
  next.advanceFrom(0, 4);
  next.finish();
  expect(readCanonicalViolations(next)).toEqual([]);
});

it('keeps the stores exact when a piece arrives out of predecessor order', () => {
  const previous = seal(distinct(8));
  const next = new PreorderContributors(previous);
  next.advanceFrom(4, 4);
  next.advanceFrom(0, 4);
  next.finish();
  expect(readCanonicalViolations(next)).toEqual([]);
});

it('keeps the stores exact when two pieces that were apart become adjacent', () => {
  const previous = seal(distinct(8));
  const next = new PreorderContributors(previous);
  next.advanceFrom(0, 2);
  next.advanceFrom(5, 3);
  next.finish();
  expect(readCanonicalViolations(next)).toEqual([]);
});

it('keeps the stores exact when a tail overwrite trims a piece to one handle, to nothing or to a trailing hole', () => {
  for (const [keys, from, count] of [
    [distinct(8), 0, 2],
    [distinct(8), 3, 1],
    [['a', undefined, 'b'], 0, 3],
  ] as const) {
    const previous = seal(keys);
    const next = new PreorderContributors(previous);
    next.advanceFrom(from, count);
    next.set('n', 99);
    next.finish();
    expect(readCanonicalViolations(next), `${keys.length} positions, forwarding ${from}+${count}`).toEqual([]);
  }
});

it('keeps the stores exact after a tail overwrite of a sealed version', () => {
  const version = seal(['a', undefined, 'b', 'c']);
  version.set('n', 99);
  expect(readCanonicalViolations(version)).toEqual([]);
});

it('keeps the stores exact when a join rotates a predecessor branch apart', () => {
  const previous = seal(distinct(16));
  const next = new PreorderContributors(previous);
  next.advanceFrom(0, 8);
  for (let index = 0; index < 20; index++) {
    next.enter();
    next.set(`f${index}`, index);
  }
  next.advanceFrom(8, 8);
  next.finish();
  expect(readCanonicalViolations(next)).toEqual([]);
});

it('keeps the stores exact when a lone predecessor handle is forwarded between fresh handles', () => {
  const previous = seal(distinct(8));
  const next = new PreorderContributors(previous);
  next.enter();
  next.set('x', 10);
  next.advanceFrom(3, 1);
  next.enter();
  next.set('y', 11);
  next.finish();
  expect(readCanonicalViolations(next)).toEqual([]);
});

it('keeps the stores exact after withdrawing a key with several handles in one shared subtree', () => {
  const previous = seal(['k', 'a', 'k', 'k', 'b', 'c', 'd', 'e']);
  const next = new PreorderContributors(previous);
  next.advanceFrom(0, 8);
  next.finish();
  next.withdraw('k');
  expect(readCanonicalViolations(next)).toEqual([]);
  expect(next.has('k')).toBe(false);
});

it('keeps the stores exact when a Solve forwards nothing', () => {
  const previous = seal(distinct(8));
  const next = new PreorderContributors(previous);
  next.enter();
  next.set('x', 10);
  next.enter();
  next.enter();
  next.set('y', 11);
  next.finish();
  expect(readCanonicalViolations(next)).toEqual([]);
});
