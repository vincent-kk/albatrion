import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { isLiveAt } from './relive/isLiveAt';

/** What a layout step takes away, as its outermost places. */
export interface LeavingPlaces {
  /** Address slots whose field goes away without another one. */
  readonly slots: ReadonlySet<number>;
  /** Objects whose address goes on under another type, so that only what lies below them goes away. */
  readonly objects: ReadonlySet<number>;
}

/**
 * List the places the open layout step takes away. A field that has yet to take its value never showed: a form that opens
 * shows every field first, and only its conditions have read the data.
 * @param state - The state with every condition and selection of the step decided and no liveness changed yet.
 * @returns The places. One below a listed place may be missing.
 */
export function listLeavingPlaces(state: State): LeavingPlaces {
  const slots = new Set<number>();
  const objects = new Set<number>();
  for (const id of state.work.layoutQueue) {
    const map = state.instanceMap[id];
    const twins = state.selectionAt[id]?.twins ?? [state.local[id]];
    const shown = map[twins.find((twin) => state.live[map[twin]]) ?? -1];
    if (
      shown === undefined ||
      state.work.entering.has(shown) ||
      isLiveAt(state, shown)
    )
      continue;
    if (!twins.some((twin) => isLiveAt(state, map[twin])))
      slots.add(state.slot[id]);
    else if (state.kind[shown] === OBJECT) objects.add(shown);
  }
  return { slots, objects };
}
