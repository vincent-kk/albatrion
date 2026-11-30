import type { SchemaTypeName } from '../../../../blueprint';

/**
 * Tell whether two selected type lists of one address have an empty intersection, `integer` counting as a `number`.
 * @param left - Accepted types of one live declaration set at the address
 * @param right - Accepted types of another live declaration set at the same address
 * @returns True when no value kind satisfies both lists
 */
export const isDisjointTypes = (
  left: readonly SchemaTypeName[],
  right: readonly SchemaTypeName[],
): boolean =>
  !left.some(
    (type) =>
      right.includes(type) ||
      (type === 'integer' && right.includes('number')) ||
      (type === 'number' && right.includes('integer')),
  );
