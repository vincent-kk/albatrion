import type { RadixNode } from './RadixNode';

/**
 * Read the minimum UTF-16 key in a page.
 * @param node - Nonempty radix subtree
 * @returns The lower bound of all keys in the subtree.
 */
export function firstKey<Value>(node: RadixNode<Value>): string {
  return 'first' in node ? node.first : node.key;
}
