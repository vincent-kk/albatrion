import type { SchemaTypeName } from '../../../../../blueprint';
import { sameList } from './sameList';

/**
 * Tell whether a merged `type` already names the non-null solved kinds (contract member `SchemaSite.kinds`,
 * settle/types/engineContract/formEngine.ts:48): a list entry for entry, `null` for none, the name for one.
 * @param type - The merged schema's `type` keyword
 * @param nonNull - The solved kinds without `null`
 * @returns Whether the keyword states exactly these kinds in this order
 */
export function isSameType(type: unknown, nonNull: readonly SchemaTypeName[]): boolean {
  return Array.isArray(type) ? sameList(type, nonNull)
    : nonNull.length === 0 ? type === 'null' : nonNull.length === 1 && type === nonNull[0];
}
