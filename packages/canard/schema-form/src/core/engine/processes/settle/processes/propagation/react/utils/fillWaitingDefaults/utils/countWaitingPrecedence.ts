import type { Form } from '../../../../../../structures/state/types/form';
import type { Instrument } from '../../../../../../structures/state/types/instrument';
import { compareMergeOrder } from '../../compareMergeOrder';
import type { FillState } from '../types/fillState';

/**
 * Count ready candidates that waited for the chosen default in the diagnostic instrument.
 * @param form - The form supplying the current merge order.
 * @param state - The pending default relation.
 * @param pick - The selected index.
 * @param instrument - Receives the number of earlier candidates.
 */
export function countWaitingPrecedence(form: Form, state: FillState, pick: number, instrument: Instrument): void {
  const { fields, candidate } = state;
  for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex++)
    if (
      candidate[fieldIndex] &&
      fieldIndex !== pick &&
      compareMergeOrder(form, fields[fieldIndex], fields[pick]) < 0
    )
      instrument.waited++;
}
