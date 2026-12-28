import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../structures/state/types/state';
import { forgetParked } from './forgetParked';
import { holdRow } from './holdRow';

/**
 * Keep a value written to an address that no live field owns until the next layout step, which either gives it to the
 * field that appears there or decides what becomes of it. A row that no declaration gives a field is the list's own at once.
 * @param state - The state; the address joins `parked`, replacing what an earlier write parked at or below it.
 * @param id - An occurrence at the address.
 * @param value - The written source.
 * @param isReplacing - Whether a rule gave the list around a waiting row as a whole.
 */
export function parkValue(
  state: State,
  id: number,
  value: unknown,
  isReplacing = false,
): void {
  if (state.template[id].isUndeclared)
    return holdRow(
      state,
      id,
      removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS),
    );
  if (state.work.parked.size > 0) forgetParked(state, id);
  state.work.parked.set(state.slot[id], {
    value,
    isPartial: false,
    isReplacing,
  });
}
