import type { RadixNode } from './RadixNode';
import { firstKey } from './firstKey';

/** An installed exact-key leaf. */
type RadixLeaf<Value> = Extract<RadixNode<Value>, { key: string }>;

/**
 * Traverse the complete radix in UTF-16 order.
 * @param root - Root of the occupied directory
 * @param from - Inclusive minimum key, when the caller reads an interval
 * @param until - Exclusive maximum key, when the caller reads an interval
 * @returns A lazy sequence of installed leaves.
 */
export function* radixLeaves<Value>(
  root: RadixNode<Value>, from?: string, until?: string,
): Generator<RadixLeaf<Value>> {
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (!node) return;
    if (until !== undefined && firstKey(node) >= until) continue;
    if ('bit' in node) {
      pending.push(node.right);
      if (from === undefined || from < firstKey(node.right)) pending.push(node.left);
    } else if (from === undefined || node.key >= from) yield node;
  }
}
