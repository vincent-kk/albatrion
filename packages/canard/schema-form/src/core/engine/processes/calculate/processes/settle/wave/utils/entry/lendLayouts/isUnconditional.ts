import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { resolveSelection } from '../../../../../../structures/state/utils/selections/resolveSelection';

/**
 * Tell whether a field shows although the conditions of its row are undecided: it states no `active`, a declaration
 * that applies already offers it, and its parent's source admits it.
 * @param state - The state; the conditions of the row are undecided.
 * @param id - A field of the row.
 * @returns Whether the field shows.
 */
export function isUnconditional(state: State, id: number): boolean {
  const parent = state.parent[id];
  const routes = state.template[parent].sourceRoutes?.get(state.local[parent]);
  const position = state.kind[parent] === ARRAY ? state.pos[id] : -1;
  const isAdmitted = routes?.admitsChild(
    state.stored[state.slot[parent]],
    state.kind[parent],
    position,
  );
  const isEarlier = (local: number) =>
    isOffered(state, state.instanceMap[id][local]);
  return (
    isAdmitted !== false &&
    isOffered(state, id) &&
    !state.template[id].twinsBefore[state.local[id]]?.some(isEarlier)
  );
}
/** Tell whether an applied declaration shows this occurrence at its address without a condition. */
function isOffered(state: State, id: number): boolean {
  if (state.template[id].ownGate[state.local[id]] >= 0) return false;
  const plan = state.selectionAt[id];
  if (!plan) return true;
  const facts =
    plan.occurrence < 0
      ? plan.initial
      : resolveSelection(state, state.instanceMap[id][plan.occurrence], plan);
  return facts.field === state.local[id];
}
