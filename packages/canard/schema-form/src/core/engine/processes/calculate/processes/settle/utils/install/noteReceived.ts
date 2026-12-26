import type { State } from '../../../../structures/state/types/state';

/**
 * Note an object that arrives where none was, so the layout step divides it as it divides loaded data. Until then its
 * hidden names are keys, which the conditions read as they were written.
 * @param state - The state before the conditions follow the write; `received` gains the object.
 * @param id - The occurrence that declares the names of the object, live or not.
 */
export function noteReceived(state: State, id: number): void {
  if (state.graph.hasConditions) state.work.received.add(id);
}
