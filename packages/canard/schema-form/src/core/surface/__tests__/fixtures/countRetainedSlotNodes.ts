import type { FieldNode } from '../../runtime/FieldNode';

/**
 * Count instances reachable through current shape and parent links.
 * @param root - Runtime root whose reachable graph must not retain earlier host lifetimes
 * @returns Unique node count, including stale hosts reached through a parent link
 */
export const countRetainedSlotNodes = (root: FieldNode): number => {
  const seen = new Set<FieldNode>();
  const pending = [root];
  while (pending.length) {
    const current = pending.pop()!;
    if (seen.has(current)) continue;
    seen.add(current);
    if (current.__parent__) pending.push(current.__parent__);
    if (current.children) pending.push(...current.children);
  }
  return seen.size;
};
