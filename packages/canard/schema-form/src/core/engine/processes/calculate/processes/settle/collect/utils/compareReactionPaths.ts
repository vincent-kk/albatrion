import type { ReactionPath } from '../../../../structures/state/types/reactionPath';

/**
 * Compare typed addresses by prefix, then numeric position before property, then property by code unit.
 * @param left - One address from the root.
 * @param right - The other address.
 * @returns A negative or positive number in path order, or zero when equal.
 */
export function compareReactionPaths(
  left: ReactionPath,
  right: ReactionPath,
): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index++) {
    const leftStep = left[index];
    const rightStep = right[index];
    if (leftStep === rightStep) continue;
    if (typeof leftStep !== typeof rightStep)
      return typeof leftStep === 'number' ? -1 : 1;
    return leftStep < rightStep ? -1 : 1;
  }
  return left.length - right.length;
}
