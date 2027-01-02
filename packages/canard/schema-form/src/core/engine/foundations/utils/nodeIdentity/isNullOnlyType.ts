import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

/**
 * Tell whether an authored `type` keyword admits nothing but null.
 * @param type - The keyword's value: a name, a list of names, or absent
 * @returns True for `null` and for a list holding only it
 */
export const isNullOnlyType = (type: unknown): boolean =>
  type === SCHEMA_TYPE_NULL ||
  (isArray(type) && type.length === 1 && type[0] === SCHEMA_TYPE_NULL);
