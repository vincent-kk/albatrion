import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  SchemaTypeName,
} from '../../../../../../../foundations/types/schemaType';
import { sameList } from './sameList';

/**
 * Tell whether a merged `type` already names the non-null solved kinds (contract member `SchemaSite.kinds`,
 * processes/calculate/structures/contract/types/calculator.ts:48): a list entry for entry, `null` for none, the name for one.
 * @param type - The merged schema's `type` keyword
 * @param nonNull - The solved kinds without `null`
 * @returns Whether the keyword states exactly these kinds in this order
 */
export function isSameType(type: unknown, nonNull: readonly SchemaTypeName[]): boolean {
  return Array.isArray(type) ? sameList(type, nonNull)
    : nonNull.length === 0 ? type === SCHEMA_TYPE_NULL : nonNull.length === 1 && type === nonNull[0];
}
