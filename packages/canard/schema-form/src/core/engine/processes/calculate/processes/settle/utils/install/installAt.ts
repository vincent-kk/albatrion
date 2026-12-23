import type { State } from '../../../../structures/state/types/state';
import type { Writer } from '../../../../structures/state/types/writer';
import { createContainers } from './createContainers';
import { refuseExcessDepth } from './refuseExcessDepth';

/**
 * Install a value at an address by a caller write or a handler write: every ancestor without an object source takes a
 * fresh empty object, then the value replaces what the address and everything below it held.
 * @param state - The state; writes stored sources, journaled, may create or retire items, and parks what is addressed
 *   to a field that is not live.
 * @param id - The occurrence written.
 * @param value - The value to install; undefined clears the source.
 * @param writer - Who installs it.
 * @throws BudgetError when the value reaches past the depth limit.
 */
export function installAt(
  state: State,
  id: number,
  value: unknown,
  writer: Writer,
): void {
  refuseExcessDepth(
    state,
    state.template[id],
    state.local[id],
    state.depth[id],
    value,
  );
  createContainers(state, id);
  state.installValue[id](state, id, value, writer);
}
