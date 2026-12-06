import type { RadixNode } from './RadixNode';
import { branch } from './branch';
import { rightBit } from './rightBit';

/** An installed exact-key leaf. */
type RadixLeaf<Value> = Extract<RadixNode<Value>, { key: string }>;

/**
 * Insert an exact new key at its distinguishing bit.
 * @param node - Nonempty subtree in the insertion route
 * @param bit - First bit distinguishing the new leaf from its neighbor
 * @param leaf - New key and installed value
 * @returns The edited subtree sharing untouched pages.
 */
export function insertLeaf<Value>(
  node: RadixNode<Value>,
  bit: number,
  leaf: RadixLeaf<Value>,
): RadixNode<Value> {
  const goesRight = rightBit(leaf.key, bit);
  if (!('bit' in node) || node.bit > bit)
    return goesRight ? branch(bit, node, leaf) : branch(bit, leaf, node);
  return rightBit(leaf.key, node.bit)
    ? branch(node.bit, node.left, insertLeaf(node.right, bit, leaf))
    : branch(node.bit, insertLeaf(node.left, bit, leaf), node.right);
}
