import { replaceHeldIssues } from './replaceHeldIssues';

/**
 * Replace issues in the lists of all nodes. A list that loses its last issue is removed.
 * @param lists - The issues each node shows, changed in place.
 * @param replace - The replacement of an issue, as in `replaceHeldIssues`.
 * @param former - Gains the list of each changed node that it does not have yet.
 */
export function replaceListedIssues<Key, Issue>(
  lists: Map<Key, readonly Issue[]> | undefined,
  replace: (issue: Issue) => Issue | null | undefined,
  former: Map<Key, readonly Issue[]>,
): void {
  if (!lists) return;
  for (const [node, list] of lists) {
    const next = replaceHeldIssues(list, replace);
    if (!next) continue;
    if (!former.has(node)) former.set(node, list);
    if (next.length) lists.set(node, next);
    else lists.delete(node);
  }
}
