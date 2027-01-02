import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';
import { RECURSION_GROWTH_LIMIT } from '../../constants/structureLimit';
import { failSettlement } from '../errors/failSettlement';

/**
 * Count an instance that a recursion made where the input gives no value. The values of an input end, so a recursion without an
 * end goes on through such places, while the instances of a large value are not counted. The first level below a value is free,
 * because every row of a large list may open one.
 * @param state - The state inside the input; notes the level of the instance (`SettlementWork.grownLevels`).
 * @param root - The root of the new instance: a recursive property that opened, or a row.
 * @param graph - Its template, one that repeats.
 * @throws BudgetError when the recursions of the input make more occurrences than they may.
 */
export function countGrowth(state: State, root: number, graph: Graph): void {
  const { work, parent } = state;
  // What a default gives a row makes instances of its own, which have no level, so the nearest one that has counts.
  let around = parent[root];
  let level: number | undefined;
  while (around >= 0 && level === undefined) {
    level = work.grownLevels.get(around);
    around = parent[around];
  }
  work.grownLevels.set(root, (level ?? 0) + 1);
  if (level === undefined) return;
  work.grownCount += graph.count;
  if (work.grownCount > RECURSION_GROWTH_LIMIT)
    failSettlement(state, 'structureLimit');
}
