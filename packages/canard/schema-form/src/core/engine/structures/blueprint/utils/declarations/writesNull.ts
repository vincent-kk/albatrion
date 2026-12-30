import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type { BlueprintSchema } from '../../types/schema';

/**
 * Tell whether an author wrote `null` among the types of a declaration. A kind inferred from structure or literals
 * accepts `null` too, but only until an applied declaration writes a `type` without it, and it is never published as a
 * `nullable` key. Every reader that treats the two apart asks here.
 * @param schema - The authored schema of one declaration.
 * @returns True for `nullable: true` and for a `type` that is or lists `null`.
 */
export const writesNull = (schema: BlueprintSchema): boolean => {
  if (typeof schema !== 'object') return false;
  const { nullable, type } = schema;
  return (
    nullable === true ||
    (isArray(type) ? type.includes(SCHEMA_TYPE_NULL) : type === SCHEMA_TYPE_NULL)
  );
};
