import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { State } from '../../../../../structures/state/types/state';
import { copyOnEntry } from '../../../../../structures/state/utils/values/copyOnEntry';
import { commit } from '../../../commit';
import { settleWaves } from '../../../wave';
import { holdRow } from '../../../utils/install/holdRow';
import { storeHidden } from '../../../utils/install/storeHidden';
import { refuseExcessDepth } from '../../../utils/install/refuseExcessDepth';
import { beginOperation } from '../writes/beginOperation';

/**
 * Write a position of an array where no declaration that applies offers a field: the value is the array's own.
 * @param state - The mounted state; sets `state.refusedInput` to whether the value was refused as cyclic (then nothing
 *   changes).
 * @param row - The representative occurrence of the row.
 * @param value - The value as the caller supplied it, copied on entry.
 * @throws BudgetError when the value reaches past the depth limit.
 */
export function updateOwnRow(state: State, row: number, value: unknown): void {
  const copied = copyOnEntry(value, []);
  state.refusedInput = copied === CYCLIC;
  if (state.refusedInput) return;
  beginOperation(state);
  refuseExcessDepth(state, state.template[row], 0, state.depth[row], copied);
  storeHidden(state, row, undefined);
  holdRow(state, row, copied);
  settleWaves(state);
  commit(state);
}
