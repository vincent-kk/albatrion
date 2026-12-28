import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { readPayload } from '../../../../../structures/state/utils/readings/readPayload';
import { holdRow } from '../../../utils/install/holdRow';
import { storeHidden } from '../../../utils/install/storeHidden';

/**
 * Give a row that got a value to its array where no declaration that applies offers a field.
 * @param state - The state; journals the row the array takes.
 * @param row - A row that got a value and that only a condition declares.
 * @param read - Reads the conditions that offer the row.
 */
export function holdOwnRow(
  state: State,
  row: number,
  read: ReadDecision,
): void {
  const isHeld = !isReservedName(state, row, read);
  const value = readPayload(state, state.slot[row]);
  // Nothing below the row is a field's source, and a field that has it leaves the array nothing to show.
  if (isHeld) storeHidden(state, row, undefined);
  holdRow(state, row, isHeld ? value : undefined);
}
