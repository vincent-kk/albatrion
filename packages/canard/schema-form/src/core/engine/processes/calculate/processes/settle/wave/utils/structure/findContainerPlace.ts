import {
  ARRAY,
  type OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Find the place where an address shows a list by its rows, or an object by its names. The layout for such a value is no proof of one:
 * where the types leave the container out, it is the layout of whatever stands for it (`layOutByValue`).
 * @param state - The state; read only.
 * @param id - An occurrence at the address.
 * @param facts - What the address chooses.
 * @param kind - The container.
 * @returns The occurrence, or -1 where no value chooses a place or the address has none for the container.
 */
export function findContainerPlace(
  state: State,
  id: number,
  facts: SelectedFacts | undefined,
  kind: typeof ARRAY | typeof OBJECT,
): number {
  const layouts = facts?.byValue;
  if (!layouts) return -1;
  const { field } = kind === ARRAY ? layouts.rows : layouts.names;
  const place = state.instanceMap[id][field];
  return state.kind[place] === kind ? place : -1;
}
