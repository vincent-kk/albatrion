import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { State } from '../../../../../structures/state/types/state';
import { copyOnEntry } from '../../../../../structures/state/utils/values/copyOnEntry';
import { commit } from '../../../commit';
import { settleWaves } from '../../../wave';
import { holdRow } from '../../../utils/install/holdRow';
import { storeHidden } from '../../../utils/install/storeHidden';
import { beginOperation } from '../writes/beginOperation';
import { spliceShownList } from './spliceShownList';

/**
 * Write a position of an array where no declaration that applies offers a field: the value is the array's own.
 * @param state - The mounted state; sets `state.hasRefusedInput` to whether the value was refused as cyclic (then nothing
 *   changes).
 * @param row - The representative occurrence of the row.
 * @param value - The value as the caller supplied it, copied on entry.
 * @throws BudgetError when the form does not settle.
 */
export function updateOwnRow(state: State, row: number, value: unknown): void {
  const copied = copyOnEntry(value, []);
  state.hasRefusedInput = copied === CYCLIC;
  if (state.hasRefusedInput) return;
  beginOperation(state);
  storeHidden(state, row, undefined);
  holdRow(state, row, copied);
  spliceShownList(state, state.parent[row], state.pos[row], 1, [copied]);
  settleWaves(state);
  commit(state);
}
