import type { State } from '../../../../../structures/state/types/state';
import { isOwnValue } from '../../../../../structures/state/utils/readings/isOwnValue';
import { changesNothing } from './changesNothing';

/**
 * Tell whether a write addressed to one field changes nothing and is dropped without an operation: the value is the
 * field's own one, which the output may leave out (`changesNothing`). A clear below a container without a value is no
 * drop: naming a child gives the container a value of its own.
 * @param state - The state before the write; read only.
 * @param id - The target.
 * @param value - The value, already copied on entry.
 * @returns True when the write opens no operation.
 */
export function isDroppedWrite(
  state: State,
  id: number,
  value: unknown,
): boolean {
  if (!changesNothing(state, id, value)) return false;
  const parent = state.parent[id];
  return (
    value !== undefined || parent < 0 || !isOwnValue(state, parent, undefined)
  );
}
