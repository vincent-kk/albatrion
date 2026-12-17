import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../../structures/state/types/state';
import { setStored } from '../../../utils/cells/setStored';

/**
 * Apply a departure setting to a departing field's slot (MODEL 356, commit rule 2): `unsetOnInactive: true` clears the
 * stored source; an `inactiveValue` stores a copy of its portion at the field's path below the owner.
 * @param state - The mounted state at commit. Stores through `setStored`; counts the departure on `state.instrument`.
 * @param at - The departing field's address slot.
 * @param value - Replacement portion to store, undefined for a clear.
 */
export function applyDeparture(
  state: State,
  at: number,
  value: unknown,
) {
  if (state.instrument) state.instrument.departures++;
  setStored(state, at, removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS));
}

