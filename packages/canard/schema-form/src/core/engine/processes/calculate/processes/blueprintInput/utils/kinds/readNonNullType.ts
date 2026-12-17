import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type { SchemaTypeName } from '../../../../../../foundations/types/schemaType';

/**
 * State the non-null solved kinds (contract member `SchemaSite.kinds`, processes/calculate/structures/contract/types/calculator.ts:48)
 * as one `type` value: one kind as its name, none as `null`, several as the list itself, frozen.
 * @param nonNull - The solved kinds without `null`; frozen in place when it holds several kinds
 * @returns The kind name, `null`, or the frozen list
 */
export function readNonNullType(nonNull: SchemaTypeName[]): SchemaTypeName | readonly SchemaTypeName[] {
  return nonNull.length === 0 ? SCHEMA_TYPE_NULL : nonNull.length === 1 ? nonNull[0] : Object.freeze(nonNull);
}
