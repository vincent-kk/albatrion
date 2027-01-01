import type { PortionRow } from '../../../../../structures/state/types/portion';
import type { State } from '../../../../../structures/state/types/state';
import { takePortion } from './takeRow/takePortion';

/**
 * Take what the place of a row holds: the value of the array and the original of the field apart, and what a reset gives it.
 * @param state - The state; the records of the objects' own keys join `ownRecords`.
 * @param row - The row.
 * @returns What the place holds; every part can be empty.
 */
export function takeRow(state: State, row: number): PortionRow {
  return {
    own: state.ownRows[state.slot[row]],
    field: takePortion(state, row, takeRow),
    original: state.original[row],
  };
}
