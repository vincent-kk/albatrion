import type { State } from '../../../../../structures/state/types/state';
import { isAdmitted } from './relive/isAdmitted';
import { readReach } from './relive/readReach';
import { isEligible } from './relive/isEligible';

/**
 * Tell whether a field is live: its parent is live and admits it, every applied `active` of the field holds and its
 * occurrence is selected (`isEligible`), and no twin declared before it at its address is eligible.
 * @param state - The mounted state; reads `live` and the decided conditions.
 * @param id - The field.
 * @returns Whether the field is live.
 */
export function isLiveAt(state: State, id: number): boolean {
  const up = state.parent[id];
  if (up >= 0 && !state.live[up]) return false;
  if (state.pos[state.slot[id]] >= readReach(state, up)) return false;
  if (!isAdmitted(state, up, id)) return false;
  const graph = state.template[id];
  const local = state.local[id];
  const instanceMap = state.instanceMap[id];
  if (!isEligible(state, graph, local, instanceMap)) return false;
  for (const twin of graph.twinsBefore[local] ?? [])
    if (isEligible(state, graph, twin, instanceMap)) return false;
  return true;
}
