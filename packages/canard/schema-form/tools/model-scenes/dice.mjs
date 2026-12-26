import { createRandom } from './forms.mjs';

/** Draws for one form: `chance` of a share, `pick` from a list, `count` from one number to another. */
export function createDice(seed) {
  const random = createRandom(seed);
  const count = (from, to) => from + Math.floor(random() * (to - from + 1));
  return {
    chance: (share) => random() < share,
    pick: (list) => list[Math.floor(random() * list.length)],
    count,
    /** Build between `from` and `to` entries. */
    many: (from, to, build) => Array.from({ length: count(from, to) }, build),
  };
}
