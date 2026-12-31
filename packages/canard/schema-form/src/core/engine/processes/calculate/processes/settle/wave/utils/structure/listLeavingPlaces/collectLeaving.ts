import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { isLiveAt } from '../isLiveAt';

/**
 * Collect a place the open layout step takes away.
 * @param state - The state with every condition and selection of the step decided and no liveness changed yet.
 * @param id - A field the step decides.
 * @param places - Gains the slot of a field that goes away without another one, or the object whose address goes on under
 *   another type.
 */
export function collectLeaving(
  state: State,
  id: number,
  { slots, objects }: { slots: Set<number>; objects: Set<number> },
): void {
  const map = state.instanceMap[id];
  const twins = state.selectionAt[id]?.twins ?? [state.local[id]];
  const shown = map[twins.find((twin) => state.live[map[twin]]) ?? -1];
  if (
    shown === undefined ||
    state.work.enteringFields.has(shown) ||
    isLiveAt(state, shown)
  )
    return;
  if (!twins.some((twin) => isLiveAt(state, map[twin])))
    slots.add(state.slot[id]);
  else if (state.kind[shown] === OBJECT) objects.add(shown);
}
