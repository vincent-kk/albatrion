import type { Form } from '../../../../../types/form';
import { readKeptValue } from '../../../../../utils/readings/readKeptValue';
import { copyValue } from '../../../../../utils/values/copyValue';
import { readFieldOutput } from '../readFieldOutput';

/**
 * Read the result of removing or updating an item, including its retained portions if it has no live reading.
 * @param form - The form at the boundary for the verb result.
 * @param item - The item at the edited position.
 * @returns Its live reading, retained snapshot, or the array output placeholder.
 */
export function readVerbItem(form: Form, item: number): unknown {
  if (form.graph.contractGates && !form.live[item]) {
    const retained = readKeptValue(form, item);
    if (retained !== undefined) return copyValue(retained);
  }
  return readFieldOutput(form, item);
}
