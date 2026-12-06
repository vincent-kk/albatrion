import type { RadixNode } from './RadixNode';

/**
 * Read the exact occupancy of a compressed page.
 * @param node - Nonempty radix subtree
 * @returns The distinct-key count of the subtree.
 */
export function countLeaves<Value>(node: RadixNode<Value>): number {
  return 'count' in node ? node.count : 1;
}
