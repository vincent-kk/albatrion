import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type { BlueprintSchema } from '../../types/schema';

/**
 * Tell whether an author wrote `null` among the types of a declaration. A kind inferred from structure or literals
 * accepts `null` too, but only until an applied declaration writes a `type` without it, and it is never published as a
 * `nullable` key. Every reader that treats the two apart asks here.
 * @param schema - The authored schema of one declaration.
 * @returns True for `nullable: true` and for a `type` that is or lists `null`.
 */
export const writesNull = (schema: BlueprintSchema): boolean =>
  typeof schema === 'object' &&
  (schema.nullable === true || [schema.type].flat().includes(SCHEMA_TYPE_NULL));
