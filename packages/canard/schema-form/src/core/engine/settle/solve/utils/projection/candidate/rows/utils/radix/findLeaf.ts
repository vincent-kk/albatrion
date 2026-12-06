import type { RadixNode } from './RadixNode';
import { rightBit } from './rightBit';

/** An installed exact-key leaf. */
type RadixLeaf<Value> = Extract<RadixNode<Value>, { key: string }>;

/**
 * Follow compressed pages to the potential owner.
 * @param node - Nonempty radix subtree
 * @param key - Exact slot or ordinal key being routed
 * @returns The routed leaf for a subsequent exact-key comparison.
 */
export function findLeaf<Value>(node: RadixNode<Value>, key: string): RadixLeaf<Value> {
  while ('bit' in node) node = rightBit(key, node.bit) ? node.right : node.left;
  return node;
}
