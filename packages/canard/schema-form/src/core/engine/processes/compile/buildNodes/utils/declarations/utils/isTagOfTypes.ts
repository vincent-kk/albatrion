import { isArray } from '@winglet/common-utils/filter';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { SchemaTypeName } from '../../../../../../foundations/types/schemaType';

/**
 * Tell whether a discriminator tag is a value of some type its host property accepts.
 * @param tag - An authored tag.
 * @param types - The host property's types.
 * @returns Whether one of the types holds the tag; a tag no type holds can never be selected.
 */
export function isTagOfTypes(
  tag: unknown,
  types: readonly SchemaTypeName[],
): boolean {
  if (tag === null) return types.includes(SCHEMA_TYPE_NULL);
  return types.some((type) =>
    type === SCHEMA_TYPE_INTEGER ? typeof tag === 'number' && Number.isInteger(tag)
    : type === SCHEMA_TYPE_ARRAY ? isArray(tag)
    : type === SCHEMA_TYPE_OBJECT ? typeof tag === 'object' && !isArray(tag)
    : typeof tag === type,
  );
}
