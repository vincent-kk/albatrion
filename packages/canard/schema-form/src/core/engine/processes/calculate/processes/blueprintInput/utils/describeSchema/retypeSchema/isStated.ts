import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  SchemaTypeName,
} from '../../../../../../../foundations/types/schemaType';
import { sameList } from './sameList';

/**
 * Tell whether a merged schema's keywords already say the solved kinds (contract member `SchemaSite.kinds`,
 * processes/calculate/structures/contract/types/calculator.ts:48), so the merge is kept: inline, an array `type` equal to the kinds and
 * no `nullable`; split, the same non-null `type`, the same nullability, and no stray `nullable` on a merge built from
 * the static kinds.
 * @param schema - The merged schema, not a boolean
 * @param kinds - The solved kinds
 * @param nullable - Whether the kinds include `null`
 * @param inline - Whether the kinds stay inline in `type`
 * @param sameType - Whether `type` already names the non-null kinds
 * @param usesStaticKinds - Whether no selected facet states kinds
 * @returns Whether the merge needs no retyped copy
 */
export function isStated(
  schema: Readonly<Record<string, unknown>>,
  kinds: readonly SchemaTypeName[],
  nullable: boolean,
  inline: boolean,
  sameType: boolean,
  usesStaticKinds: boolean,
): boolean {
  const sameNullable = nullable === (schema.nullable === true || schema.type === SCHEMA_TYPE_NULL);
  return inline ? schema.nullable === undefined && Array.isArray(schema.type) && sameList(schema.type, kinds)
    : sameType && sameNullable && (!usesStaticKinds || nullable || schema.nullable === undefined);
}
