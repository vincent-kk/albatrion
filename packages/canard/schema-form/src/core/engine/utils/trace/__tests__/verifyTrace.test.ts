import { describe, expect, it } from 'vitest';

import { verifyTrace } from '../verifyTrace';

/** Values whose identity `===` and `Object.is` judge differently (NaN, signed zeros) beside plain ones. */
const VALUES: readonly unknown[] = [NaN, 0, -0, undefined, null, {}, {}, 'x'];

/** Every list of length 0 to 2 over `VALUES`. */
const LISTS: readonly (readonly unknown[])[] = [
  [],
  ...VALUES.map((value) => [value]),
  ...VALUES.flatMap((first) => VALUES.map((second) => [first, second])),
];

/** The specification, written apart from the implementation: same length and `Object.is` at every position. */
const specified = (held: readonly unknown[], now: readonly unknown[]): boolean => {
  if (held.length !== now.length) return false;
  for (let index = 0; index < held.length; index++)
    if (!Object.is(now[index], held[index])) return false;
  return true;
};

describe('verifyTrace', () => {
  it('agrees with the specification over every pair of generated lists', () => {
    let disagreements = 0;
    for (const held of LISTS)
      for (const now of LISTS)
        if (verifyTrace(held, now) !== specified(held, now)) disagreements++;
    expect(LISTS.length ** 2).toBe(5329);
    expect(disagreements).toBe(0);
  });

  it('tells signed zeros apart and keeps NaN equal to NaN', () => {
    expect(verifyTrace([NaN], [NaN])).toBe(true);
    expect(verifyTrace([0], [-0])).toBe(false);
    expect(verifyTrace([-0], [-0])).toBe(true);
  });

  it('compares objects by identity, not content', () => {
    const object = {};
    expect(verifyTrace([object], [object])).toBe(true);
    expect(verifyTrace([{}], [{}])).toBe(false);
  });

  it('refuses an absent list and a length difference, even with an undefined entry', () => {
    expect(verifyTrace(undefined, [])).toBe(false);
    expect(verifyTrace([], undefined)).toBe(false);
    expect(verifyTrace(undefined, undefined)).toBe(false);
    expect(verifyTrace([undefined], [])).toBe(false);
    expect(verifyTrace([], [])).toBe(true);
  });
});
