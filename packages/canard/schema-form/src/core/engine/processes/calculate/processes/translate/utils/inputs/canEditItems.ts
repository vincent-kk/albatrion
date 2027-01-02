import { isArray } from '@winglet/common-utils/filter';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { Reading } from '../../../../structures/contract/types/calculator';

/**
 * Tell whether an array verb may edit a live field (code ARRAY_METHOD_ON_NON_ARRAY, decided before `operate` from
 * `kinds` and `childRefs`; `OperationInput` kind `array`): its selected kinds include `array`, and it either has a
 * child layout or its kinds exclude `object`. A field whose value chooses between rows and names is edited whatever it shows, because the
 * verb makes its value a list. So is a field that shows a list whole, whatever its node: a value that no declaration gives rows is a list all
 * the same.
 * @param reading - The field's reading at the last boundary.
 * @returns Whether the verb runs; false refuses it with the form unchanged.
 */
export function canEditItems(reading: Reading): boolean {
  return (
    reading.canTakeRows === true ||
    isArray(reading.value) ||
    (reading.kinds.includes(SCHEMA_TYPE_ARRAY) &&
      (reading.childRefs !== null || !reading.kinds.includes(SCHEMA_TYPE_OBJECT)))
  );
}
