import type { State } from '../../../../../../structures/state/types/state';
import type { Instrument } from '../../../../../../structures/state/types/instrument';
import { compareMergeOrder } from '../../compareMergeOrder';
import type { FillState } from '../types/fillState';

/**
 * Count ready candidates that waited for the chosen default in the diagnostic instrument.
 * @param state - The state supplying the current merge order.
 * @param fillState - The pending default relation.
 * @param pick - The selected index.
 * @param instrument - Receives the number of earlier candidates.
 */
export function countWaitingPrecedence(state: State, fillState: FillState, pick: number, instrument: Instrument): void {
  const { fields, candidate } = fillState;
  for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex++)
    if (
      candidate[fieldIndex] &&
      fieldIndex !== pick &&
      compareMergeOrder(state, fields[fieldIndex], fields[pick]) < 0
    )
      instrument.waited++;
}
