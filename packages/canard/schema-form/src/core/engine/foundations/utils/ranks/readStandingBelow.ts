import type { Standing } from './standing';

/**
 * Express where a declaration stands below another one that it extends.
 * @param around - Where the other one stands.
 * @param standing - Where the declaration stands, in the same coordinates.
 * @returns The rest of the rank, and one number of references for the level of the other one, counted from it, and one for
 *   each level below. All of them are 0 outside a reference with a setting beside it.
 */
export function readStandingBelow(
  around: Standing,
  { rank, depths }: Standing,
): Standing {
  const below = rank.slice(around.rank.length);
  const levels = 1 + below.length / 2;
  const own = depths.slice(-levels);
  const followed = new Array<number>(levels - own.length).fill(0).concat(own);
  followed[0] -= around.depths.at(-1) ?? 0;
  return { rank: below, depths: followed };
}
