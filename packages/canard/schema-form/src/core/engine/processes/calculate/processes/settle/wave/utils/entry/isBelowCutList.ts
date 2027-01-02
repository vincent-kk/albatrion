import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Tell whether a field that appears does so below a list that a rule gave anew in this wave. Only the value it appears with
 * is its own then, and what does not show inside it has what the rule gave.
 * @param state - The state after a layout step, before its cut containers are settled.
 * @param id - A field that appears.
 * @returns What cut the nearest container around the field that showed as the wave started.
 */
export function isBelowCutList(state: State, id: number): boolean {
  for (let up = state.parent[id]; up >= 0; up = state.parent[up]) {
    if (state.work.listCutContainers.has(up)) return true;
    if (findLiveTwin(state.snapshot, up) >= 0) return false;
  }
  return false;
}
