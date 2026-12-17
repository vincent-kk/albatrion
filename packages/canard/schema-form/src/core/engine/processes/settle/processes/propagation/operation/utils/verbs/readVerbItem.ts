import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { Form } from '../../../../../structures/state/types/form';
import { readKeptValue } from '../../../../../structures/state/utils/readings/readKeptValue';
import { readFieldOutput } from '../../../utils/lifetimes/readFieldOutput';

/**
 * Read the result of removing or updating an item, including its retained portions if it has no live reading.
 * @param form - The form at the boundary for the verb result.
 * @param item - The item at the edited position.
 * @returns Its live reading, retained snapshot, or the array output placeholder.
 */
export function readVerbItem(form: Form, item: number): unknown {
  if (form.graph.contractGates && !form.live[item]) {
    const retained = readKeptValue(form, item);
    if (retained !== undefined) return removeUndefined(retained, COPY_REMOVE_UNDEFINED_OPTIONS);
  }
  return readFieldOutput(form, item);
}
