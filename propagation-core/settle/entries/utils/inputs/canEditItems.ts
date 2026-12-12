import type { Reading } from '../../../types/engineContract/formEngine';

/**
 * Tell whether an array verb may edit a live field (code ARRAY_METHOD_ON_NON_ARRAY, decided before `operate` from
 * `kinds` and `childRefs`; `OperationInput` kind `array`): its selected kinds include `array`, and it either has a
 * child layout or its kinds exclude `object` (product `settle/solve/utils/projection/projectField.ts:413-415`).
 * @param reading - The field's reading at the last boundary.
 * @returns Whether the verb runs; false refuses it with the form unchanged.
 */
export function canEditItems(reading: Reading): boolean {
  return reading.kinds.includes('array') && (reading.childRefs !== null || !reading.kinds.includes('object'));
}
