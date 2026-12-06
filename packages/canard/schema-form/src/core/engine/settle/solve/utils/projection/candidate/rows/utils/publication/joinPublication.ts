import { createPublicationBranch as branch } from './createPublicationBranch';
import { createPublicationGap } from './createPublicationGap';
import type { PublicationNode } from './PublicationNode';
import { readPublicationHead } from './readPublicationHead';
import { readPublicationTail } from './readPublicationTail';

/** @param node - Occupied subtree. @returns Its AVL height; a lifetime or gap leaf is 0. */
function height(node: PublicationNode): number {
  return typeof node === 'number' || 'gap' in node ? 0 : node.height;
}

/**
 * Remove the gap leaf at one end of a rope.
 * @param node - A rope whose leaf at that end is a gap leaf
 * @param isEnd - Whether to remove the last leaf rather than the first
 * @returns The rest of the rope and the removed gap's width.
 */
function peelGap(node: PublicationNode, isEnd: boolean): readonly [PublicationNode | undefined, number] {
  if (typeof node === 'number') throw new Error('A lifetime leaf is not a gap');
  if ('gap' in node) return [undefined, node.gap];
  const [rest, width] = peelGap(isEnd ? node.right : node.left, isEnd);
  return [isEnd ? joinPublication(node.left, rest) : joinPublication(rest, node.right), width];
}

/**
 * Concatenate two AVL ropes by descending only the taller spine. Two gap leaves that meet at the
 * boundary are merged into one, so no two adjacent leaves are gap leaves when neither input has any.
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
  if (readPublicationTail(left) === undefined && readPublicationHead(right) === undefined) {
    const [before, leftGap] = peelGap(left, true);
    const [after, rightGap] = peelGap(right, false);
    return joinPublication(joinPublication(before, createPublicationGap(leftGap + rightGap)), after);
  }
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
