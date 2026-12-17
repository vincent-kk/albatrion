import type { State } from '../../../../../structures/state/types/state';

/** Merge key of an occurrence: its declaration path (local indices from the root down), then its nested item positions. */
export type MergeKey = readonly [declaration: number[], positions: number[]];

/**
 * Read the merge key of an occurrence (merge order: declaration order in preorder, enclosing array places first, then
 * nested item positions).
 * @param state - The mounted state; read only.
 * @param id - An occurrence id.
 * @returns A new key; two new lists in a new pair.
 */
export function readMergeKey(state: State, id: number): MergeKey {
  const declaration: number[] = [];
  const positions: number[] = [];
  for (let at = id; ; ) {
    declaration.push(state.local[at]);
    const item = state.instanceMap[at][0];
    const array = state.parent[item];
    if (array < 0) break;
    positions.push(state.pos[item]);
    at = array;
  }
  return [declaration.reverse(), positions.reverse()];
}
