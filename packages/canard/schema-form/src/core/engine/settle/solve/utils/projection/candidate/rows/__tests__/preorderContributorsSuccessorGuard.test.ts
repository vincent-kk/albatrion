import { expect, it } from 'vitest';

import { PreorderContributors } from '../PreorderContributors';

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

// The reissue proof assumes a sealed version allocates no id while a successor still edits from it.
it('refuses a sealed tail overwrite while a successor editor opened from the version is editing', () => {
  const previous = seal(['a', 'b']);
  const next = new PreorderContributors(previous);
  expect(() => previous.set('c', 9)).toThrow();
  next.finish();
  previous.set('c', 9);
  expect([...previous.entries()]).toEqual([['a', 0], ['c', 9]]);
});

it('refuses a withdraw while a successor editor opened from the version is editing', () => {
  const previous = seal(['a', 'b']);
  const next = new PreorderContributors(previous);
  expect(() => previous.withdraw('a')).toThrow();
  next.finish();
  previous.withdraw('a');
  expect([...previous.entries()]).toEqual([['b', 1]]);
});

it('follows the latest successor, so an editor dropped without finish locks only until the next one finishes', () => {
  const previous = seal(['a', 'b']);
  void new PreorderContributors(previous);
  expect(() => previous.withdraw('a')).toThrow();
  new PreorderContributors(previous).finish();
  previous.withdraw('a');
  expect([...previous.entries()]).toEqual([['b', 1]]);
});

it('does not lock a version for a reader that pins it', () => {
  const previous = seal(['a', 'b']);
  void new PreorderContributors(previous, true);
  previous.withdraw('a');
  expect([...previous.entries()]).toEqual([['b', 1]]);
});
