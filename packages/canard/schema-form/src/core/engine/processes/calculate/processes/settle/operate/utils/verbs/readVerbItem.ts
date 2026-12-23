import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../../structures/state/types/state';
import { readKeptValue } from '../../../../../structures/state/utils/readings/readKeptValue';
import { readFieldOutput } from '../../../utils/lifetimes/readFieldOutput';

/**
 * Read the result of removing or updating an item, including its retained portions if it has no live reading.
 * @param state - The state at the boundary for the verb result.
 * @param item - The item at the edited position.
 * @returns Its live reading or retained snapshot; undefined at a vacant position.
 */
export function readVerbItem(state: State, item: number): unknown {
  if (state.graph.contractGates && !state.live[item]) {
    const retained = readKeptValue(state, item);
    if (retained !== undefined) return removeUndefined(retained, COPY_REMOVE_UNDEFINED_OPTIONS);
  }
  return readFieldOutput(state, item);
}
