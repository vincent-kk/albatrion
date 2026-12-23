import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * Keep a value written to an address that no live field owns until the next layout step, which either gives it to the
 * field that appears there or decides what becomes of it.
 * @param state - The state; the address joins `parked`, replacing what an earlier write parked at or below it.
 * @param id - An occurrence at the address.
 * @param value - The written source.
 */
export function parkValue(state: State, id: number, value: unknown): void {
  if (state.work.parked.size > 0) forgetParked(state, id);
  state.work.parked.set(state.slot[id], { value, isPartial: false });
}
/** Drop what earlier writes parked at and below an address. */
function forgetParked(state: State, id: number): void {
  state.work.parked.delete(state.slot[id]);
  if (state.kind[id] !== OBJECT) return;
  const map = state.instanceMap[id];
  for (const child of state.template[id].children[state.local[id]])
    forgetParked(state, map[child]);
}
