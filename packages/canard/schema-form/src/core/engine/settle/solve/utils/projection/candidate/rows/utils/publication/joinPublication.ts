import type { PublicationNode } from './PublicationNode';
import { publicationSize } from './publicationSize';
import { publicationWidth } from './publicationWidth';
import { readPublicationFirst } from './readPublicationFirst';

/** @param node - Occupied subtree. @returns Its AVL height; a lifetime or gap leaf is 0. */
function height(node: PublicationNode): number {
  return typeof node === 'number' || 'gap' in node ? 0 : node.height;
}

/** @param left - Earlier subtree. @param right - Later subtree. @returns Their immutable branch. */
function branch(left: PublicationNode, right: PublicationNode): PublicationNode {
  const split = readPublicationFirst(right);
  return {
    left, right, size: publicationSize(left) + publicationSize(right),
    width: publicationWidth(left) + publicationWidth(right),
    first: readPublicationFirst(left) ?? split,
    split,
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
  if (typeof left !== 'number' && 'left' in left && height(left) > height(right) + 1) {
    const joined = joinPublication(left.right, right) ?? right;
    if (typeof joined === 'number' || !('left' in joined) || height(joined) <= height(left.left) + 1)
      return branch(left.left, joined);
    if (typeof joined.left === 'number' || height(joined.left) <= height(joined.right) || !('left' in joined.left))
      return branch(branch(left.left, joined.left), joined.right);
    return branch(branch(left.left, joined.left.left), branch(joined.left.right, joined.right));
  }
  if (typeof right !== 'number' && 'left' in right && height(right) > height(left) + 1) {
    const joined = joinPublication(left, right.left) ?? left;
    if (typeof joined === 'number' || !('left' in joined) || height(joined) <= height(right.right) + 1)
      return branch(joined, right.right);
    if (typeof joined.right === 'number' || height(joined.right) <= height(joined.left) || !('left' in joined.right))
      return branch(joined.left, branch(joined.right, right.right));
    return branch(branch(joined.left, joined.right.left), branch(joined.right.right, right.right));
  }
  return branch(left, right);
}
