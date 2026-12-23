import type { PropertyDeclaration } from '../../types/node';

/** The highest rank of a keyword whose schemas all belong to the declaration: a property or item is 0, `allOf` 1. */
const LAST_FIXED_RANK = 1;

/**
 * Tell whether a declaration is authored for its field without a choice between branches: reached through properties,
 * items and `allOf` alone, whatever `controls.active` it carries. One in `then`, `else`, `oneOf` or `anyOf` is not.
 * @param declaration - A declaration; its `order` alternates the rank of a keyword and a position.
 * @returns Whether every keyword on the way is fixed.
 */
export function isFixedDeclaration({
  order,
}: Pick<PropertyDeclaration, 'order'>): boolean {
  return order.every(
    (step, index) => index % 2 === 1 || step <= LAST_FIXED_RANK,
  );
}
