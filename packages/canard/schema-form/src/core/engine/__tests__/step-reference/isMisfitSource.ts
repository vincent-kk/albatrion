import { isArrayLeaf } from './isArrayLeaf';
import type { Kind, Value } from './types';

/**
 * Judge a live field's source before composition and output omission.
 * @param source - Raw source of the field, with undefined denoting absence.
 * @param accepted - Its reading under the selected types.
 * @param types - Selected types including any nullable contribution.
 * @param isItem - Whether the address is an array position.
 * @returns Whether the field holds a rejected source other than an empty item.
 */
export function isMisfitSource(
  source: Value,
  accepted: Value,
  types: readonly Kind[],
  isItem: boolean,
): boolean {
  return (
    source !== undefined &&
    accepted === undefined &&
    !(source === null && isItem && isArrayLeaf(types))
  );
}
