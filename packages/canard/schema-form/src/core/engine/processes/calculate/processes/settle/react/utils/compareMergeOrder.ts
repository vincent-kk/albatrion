import type { State } from '../../../../structures/state/types/state';
import { compareMergeKeys } from './mergeOrder/compareMergeKeys';
import { readMergeKey } from './mergeOrder/readMergeKey';

/**
 * Orders two occurrences by merge order: declaration order (preorder: enclosing array places, then template ids),
 * then nested item positions. A sort reads one key per element instead (`sortIndicesByMergeOrder`).
 * @param state - The mounted state; read only.
 * @param left - An occurrence id.
 * @param right - An occurrence id.
 * @returns Negative when `a` merges first, positive when `b` does, 0 when neither does.
 */
export function compareMergeOrder(state: State, left: number, right: number): number {
  if (state.template[left] === state.graph && state.template[right] === state.graph) return left - right;
  return compareMergeKeys(readMergeKey(state, left), readMergeKey(state, right));
}
