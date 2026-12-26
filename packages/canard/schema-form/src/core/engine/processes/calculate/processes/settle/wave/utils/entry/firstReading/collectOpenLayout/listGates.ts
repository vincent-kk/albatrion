import {
  ARRAY,
  GATE,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { visitInstance } from '../visitInstance';

/**
 * List the conditions of a row and of the rows in it.
 * @param state - The state; read only.
 * @param row - The row.
 * @param gates - Gains the conditions.
 */
export function listGates(state: State, row: number, gates: Set<number>): void {
  visitInstance(state, row, (id) => {
    if (state.kind[id] === GATE) gates.add(id);
    else if (state.kind[id] === ARRAY)
      for (const item of state.items[id]!) listGates(state, item, gates);
  });
}
