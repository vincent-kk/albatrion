import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * Drop what earlier writes of the input parked at and below an address.
 * @param state - The state; `parkedValues` loses the addresses.
 * @param id - An occurrence at the address.
 */
export function forgetParked(state: State, id: number): void {
  state.work.parkedValues.delete(state.slot[id]);
  if (state.kind[id] !== OBJECT) return;
  const map = state.contentMap[id];
  for (const child of state.contentTemplate[id].children[
    state.contentLocal[id]
  ])
    forgetParked(state, map[child]);
}
