import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintSchema } from '../../../../../structures/blueprint';

/**
 * Narrow an authored value to a subschema a step can enter.
 * @param value - Value found at a schema keyword or one of its entries.
 * @returns True for a boolean schema or a non-null, non-array object.
 */
export const isSchemaValue = (value: unknown): value is BlueprintSchema =>
  typeof value === 'boolean' ||
  (value !== null && typeof value === 'object' && !isArray(value));
