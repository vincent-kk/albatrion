// Frozen for judge W from src/core/engine/settle/utils/order/compareFieldPaths.ts at 544b08ba1.
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';

/**
 * Order two field addresses in preorder: an ancestor precedes its descendants.
 * At the first differing token an array position compares numerically, a property
 * name by UTF-16 code units, and a position precedes a name.
 * @param left - Current address of the first instance.
 * @param right - Current address of the second instance.
 * @returns Negative when left comes first, positive when right does, zero only for equal addresses.
 */
export function compareFieldPaths(left: FieldPath, right: FieldPath): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index++) {
    const leftToken = left[index];
    const rightToken = right[index];
    if (leftToken === rightToken) continue;
    if (typeof leftToken === 'number')
      return typeof rightToken === 'number' ? leftToken - rightToken : -1;
    if (typeof rightToken === 'number') return 1;
    return leftToken < rightToken ? -1 : 1;
  }
  return left.length - right.length;
}
