import type { PublicationNode } from './PublicationNode';
import { publicationSize } from './publicationSize';

/** @param node - Occupied subtree. @returns Its AVL height. */
function height(node: PublicationNode): number {
  return typeof node === 'number' ? 0 : node.height;
}

/** @param left - Earlier subtree. @param right - Later subtree. @returns Their immutable branch. */
function branch(left: PublicationNode, right: PublicationNode): PublicationNode {
  return {
    left, right, size: publicationSize(left) + publicationSize(right),
    first: typeof left === 'number' ? left : left.first,
    split: typeof right === 'number' ? right : right.first,
    height: Math.max(height(left), height(right)) + 1,
  };
}

/**
 * Concatenate two AVL ropes by descending only the taller spine.
 * @param left - Earlier publication interval
 * @param right - Later publication interval
 * @returns Their ordered rope, sharing the interiors of both intervals.
 */
export function joinPublication(
  left: PublicationNode | undefined,
  right: PublicationNode | undefined,
): PublicationNode | undefined {
  if (left === undefined) return right;
  if (right === undefined) return left;
  if (typeof left !== 'number' && height(left) > height(right) + 1) {
    const joined = joinPublication(left.right, right) ?? right;
    if (typeof joined === 'number' || height(joined) <= height(left.left) + 1)
      return branch(left.left, joined);
    if (typeof joined.left === 'number' || height(joined.left) <= height(joined.right))
      return branch(branch(left.left, joined.left), joined.right);
    return branch(branch(left.left, joined.left.left), branch(joined.left.right, joined.right));
  }
  if (typeof right !== 'number' && height(right) > height(left) + 1) {
    const joined = joinPublication(left, right.left) ?? left;
    if (typeof joined === 'number' || height(joined) <= height(right.right) + 1)
      return branch(joined, right.right);
    if (typeof joined.right === 'number' || height(joined.right) <= height(joined.left))
      return branch(joined.left, branch(joined.right, right.right));
    return branch(branch(joined.left, joined.right.left), branch(joined.right.right, right.right));
  }
  return branch(left, right);
}
