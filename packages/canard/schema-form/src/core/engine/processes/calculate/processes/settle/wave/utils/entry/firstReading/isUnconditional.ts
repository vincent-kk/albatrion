import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { collectSelected } from '../../../../../../structures/state/utils/selections/collectSelected';
import { matchesGate } from '../../../../../../structures/state/utils/selections/matchesGate';

/**
 * Tell whether a field shows although the conditions of its row are undecided: a declaration that applies already offers
 * it, none of those states an `active`, and its parent's source admits it.
 * @param state - The state; read only.
 * @param id - A field of the row.
 * @param undecided - Conditions whose decision does not count.
 * @returns Whether the field shows.
 */
export function isUnconditional(
  state: State,
  id: number,
  undecided: ReadonlySet<number>,
): boolean {
  const parent = state.parent[id];
  const routes = state.template[parent].sourceRoutes?.get(state.local[parent]);
  const position = state.kind[parent] === ARRAY ? state.pos[id] : -1;
  const isAdmitted = routes?.admitsChild(
    state.stored[state.slot[parent]],
    state.kind[parent],
    position,
  );
  const isEarlier = (local: number) =>
    isOffered(state, state.instanceMap[id][local], undecided);
  return (
    isAdmitted !== false &&
    isOffered(state, id, undecided) &&
    !state.template[id].twinsBefore[state.local[id]]?.some(isEarlier)
  );
}
/** Tell whether the applied declarations show this occurrence at its address without a condition. */
function isOffered(
  state: State,
  id: number,
  undecided: ReadonlySet<number>,
): boolean {
  const plan = state.selectionAt[id];
  if (!plan) return state.template[id].ownGate[state.local[id]] < 0;
  const [key, applied] = collectSelected(state, id, plan, undecided);
  const instance = state.instanceMap[id];
  const conditions = applied.flatMap((contribution) => contribution.conditions);
  const isStated = conditions.some(({ appliesWhen }) =>
    appliesWhen.every(
      (guard) =>
        !undecided.has(instance[guard.occurrence]) &&
        matchesGate(state, instance, guard),
    ),
  );
  return !isStated && plan.resolve(key, applied).field === state.local[id];
}
