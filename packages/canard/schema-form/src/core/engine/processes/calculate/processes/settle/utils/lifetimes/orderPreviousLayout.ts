import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { readChildPosition } from '../../../../structures/state/utils/address/readChildPosition';
import { listInPreorder } from './listInPreorder';

/**
 * List fields in the layout before the operation: a row at the position its last reading shows, a named field at the
 * place its declaration gives it, which no operation changes.
 * @param engineState - Holds the earlier readings until the outcome is collected.
 * @param state - The core state; reads the parents.
 * @param shown - Occurrences whose lifetime was published before the operation.
 * @returns The occurrences in preceding preorder.
 */
export function orderPreviousLayout(engineState: EngineState, state: State, shown: ReadonlySet<number>): number[] {
  return listInPreorder(state, shown, (id) => {
    const position = engineState.readings.get(engineState.refOf[id])?.segments.at(-1);
    return typeof position === 'number' ? position : readChildPosition(state, id);
  });
}
