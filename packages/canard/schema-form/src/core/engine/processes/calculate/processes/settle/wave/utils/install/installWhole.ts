import type { State } from '../../../../../structures/state/types/state';
import { hasValuelessParent } from '../../../../../structures/state/utils/readings/hasValuelessParent';
import { isMisfit } from '../../../../../structures/state/utils/readings/isMisfit';
import { isOwnValue } from '../../../../../structures/state/utils/readings/isOwnValue';
import { installAt } from '../../../utils/install/installAt';

/**
 * Install a handler's value at a field. One for a hidden field waits for the layout step, and one that leaves the
 * field's own value as it is does nothing, unless it names a field of an object without a value.
 * @param state - The state in the reaction phase; journals the sources.
 * @param id - The field.
 * @param value - The value, already combined with what is protected.
 * @returns Whether the write takes effect at a live field.
 */
export function installWhole(
  state: State,
  id: number,
  value: unknown,
): boolean {
  const isLive = !!state.live[id];
  if (
    isLive &&
    isOwnValue(state, id, value) &&
    !isMisfit(state, id) &&
    !(value === undefined && hasValuelessParent(state, id))
  )
    return false;
  installAt(state, id, value, 'rule');
  return isLive;
}
