import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Tell whether a field is a row of a list that has yet to take a value the input wrote to it. Such a row still holds what
 * it held before, so it appears once the list has its value, within the same step.
 * @param state - The state; reads the values the input wrote to addresses that were hidden.
 * @param id - The field.
 * @returns Whether the row has to wait.
 */
export function waitsForList(state: State, id: number): boolean {
  const list = state.parent[id];
  return state.kind[list] === ARRAY && state.work.parked.has(state.slot[list]);
}
