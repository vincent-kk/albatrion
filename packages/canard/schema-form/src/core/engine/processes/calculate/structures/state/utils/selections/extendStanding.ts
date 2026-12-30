import type { Standing } from '../../../../../../foundations/utils/ranks/standing';

/**
 * Express where a declaration stands from where the one around it does.
 * @param around - Where the declaration around stands.
 * @param below - Where the declaration stands below that one.
 */
export function extendStanding(around: Standing, below: Standing): Standing {
  const at = around.depths.length - 1;
  return {
    rank: [...around.rank, ...below.rank],
    // The first level below a declaration is the last level of that one.
    depths: [
      ...around.depths.slice(0, at),
      (around.depths[at] ?? 0) + (below.depths[0] ?? 0),
      ...below.depths.slice(1),
    ],
  };
}
