import type { RadixNode } from './RadixNode';
import { countLeaves } from './countLeaves';
import { firstKey } from './firstKey';

/** A branch with two occupied children. */
type RadixBranch<Value> = Extract<RadixNode<Value>, { bit: number }>;

/**
 * Combine two occupied child pages.
 * @param bit - First distinguishing bit for the children
 * @param left - Lower child subtree
 * @param right - Upper child subtree
 * @returns A branch with the combined count and least key.
 */
export function branch<Value>(
  bit: number,
  left: RadixNode<Value>,
  right: RadixNode<Value>,
): RadixBranch<Value> {
  return {
    bit,
    left,
    right,
    first: firstKey(left),
    count: countLeaves(left) + countLeaves(right),
  };
}
