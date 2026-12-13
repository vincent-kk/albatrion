import type { ReactionPath } from '../../types/reactionLineage';

/**
 * Compare typed addresses by prefix, then numeric position before property, then property by code unit.
 * @param left - One address from the root.
 * @param right - The other address.
 * @returns A negative or positive number in path order, or zero when equal.
 */
export function compareReactionPaths(left: ReactionPath, right: ReactionPath): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index++) {
    const a = left[index];
    const b = right[index];
    if (a === b) continue;
    if (typeof a !== typeof b) return typeof a === 'number' ? -1 : 1;
    return a < b ? -1 : 1;
  }
  return left.length - right.length;
}
