import type { State } from '../../../../structures/state/types/state';
import { isReservedName } from '../../../../structures/state/utils/readings/isReservedName';
import { gaveContents } from './wasFieldName/gaveContents';

/**
 * Tell whether a name of an object or a row of a list was a field's as the wave started: a declaration in effect then offers it.
 * What a rule writes there is the field's; under any other name it belongs to the object or the list, also when a field takes
 * the name later in the wave.
 * @param state - The state; the snapshot has the form the rules of the wave read, before and after the layout step.
 * @param child - The first occurrence at the name, or the row.
 * @returns False for a name that only declarations without effect offer, also where such a one alone makes the address its container.
 */
export function wasFieldName(state: State, child: number): boolean {
  const container = state.parent[child];
  return (
    isReservedName(state.snapshot, child) &&
    (container < 0 || gaveContents(state, container))
  );
}
