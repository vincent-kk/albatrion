import type { State } from '../../../../../structures/state/types/state';
import { isMisfit } from '../../../../../structures/state/utils/readings/isMisfit';
import { isOwnValue } from '../../../../../structures/state/utils/readings/isOwnValue';
import { readKeptValue } from '../../../../../structures/state/utils/readings/readKeptValue';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';

/**
 * Tell whether a write addressed to one field changes nothing and is dropped without an operation: the value is the
 * field's own one, which the output may leave out. A misfit target always takes its write, since the kept source is
 * not what it reads. A clear below a container without a value is no drop either: naming a child gives the container a
 * value of its own.
 * @param state - The state before the write; read only.
 * @param id - The target; an array verb can address a retained item, which is compared with what it keeps.
 * @param value - The value, already copied on entry.
 * @returns True when the write opens no operation.
 */
export function isDroppedWrite(
  state: State,
  id: number,
  value: unknown,
): boolean {
  if (state.graph.contractGates && !state.live[id])
    return isDeepSame(value, readKeptValue(state, id));
  if (!isOwnValue(state, id, value) || isMisfit(state, id)) return false;
  const parent = state.parent[id];
  return (
    value !== undefined || parent < 0 || !isOwnValue(state, parent, undefined)
  );
}
