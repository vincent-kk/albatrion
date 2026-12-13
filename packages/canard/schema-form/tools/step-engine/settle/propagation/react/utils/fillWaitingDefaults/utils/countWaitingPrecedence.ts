import type { Form } from '../../../../types/form';
import type { Instrument } from '../../../../types/instrument';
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
  for (let v = 0; v < fields.length; v++)
    if (
      candidate[v] &&
      v !== pick &&
      compareMergeOrder(form, fields[v], fields[pick]) < 0
    )
      instrument.waited++;
}
