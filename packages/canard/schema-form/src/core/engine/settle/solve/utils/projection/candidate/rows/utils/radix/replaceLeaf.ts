import type { RadixNode } from './RadixNode';
import { branch } from './branch';
import { rightBit } from './rightBit';

/** An installed exact-key leaf. */
type RadixLeaf<Value> = Extract<RadixNode<Value>, { key: string }>;

/**
 * Apply a verified replacement or withdrawal.
 * @param node - Subtree containing the verified key
 * @param key - Exact key to edit
 * @param leaf - Replacement leaf or undefined for removal
 * @returns The edited subtree, which is absent if its last leaf was removed.
 */
export function replaceLeaf<Value>(
  node: RadixNode<Value>,
  key: string,
  leaf: RadixLeaf<Value> | undefined,
): RadixNode<Value> | undefined {
  if (!('bit' in node)) return leaf;
  if (rightBit(key, node.bit)) {
    const right = replaceLeaf(node.right, key, leaf);
    return right ? branch(node.bit, node.left, right) : node.left;
  }
  const left = replaceLeaf(node.left, key, leaf);
  return left ? branch(node.bit, left, node.right) : node.right;
}
