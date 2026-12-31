import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { sameList } from '../../../../../../foundations/utils/compute/sameList';
import type {
  SchemaTypeName,
} from '../../../../../../foundations/types/schemaType';

/**
 * Tell whether a merged schema's keywords already say the solved kinds, so the merge is kept: inline, an array `type` equal to the kinds and
 * no `nullable`; split, the same non-null `type`, the same nullability, and no stray `nullable` on a merge that
 * may not state one.
 * @param schema - The merged schema, not a boolean
 * @param kinds - The solved kinds
 * @param nullable - Whether the kinds include a written `null`
 * @param inline - Whether the kinds stay inline in `type`
 * @param sameType - Whether `type` already names the non-null kinds
 * @param mayStateFalse - Whether `nullable: false` tells that a selected type removed a written `null`
 * @returns Whether the merge needs no retyped copy
 */
export function isStated(
  schema: Readonly<Record<string, unknown>>,
  kinds: readonly SchemaTypeName[],
  nullable: boolean,
  inline: boolean,
  sameType: boolean,
  mayStateFalse: boolean,
): boolean {
  const sameNullable = nullable === (schema.nullable === true || schema.type === SCHEMA_TYPE_NULL);
  return inline ? schema.nullable === undefined && isArray(schema.type) && sameList(schema.type, kinds)
    : sameType && sameNullable && (mayStateFalse || nullable || schema.nullable === undefined);
}
