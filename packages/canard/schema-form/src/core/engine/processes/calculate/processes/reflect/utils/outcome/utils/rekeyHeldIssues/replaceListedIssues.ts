import { replaceHeldIssues } from './replaceHeldIssues';

/**
 * Replace issues in the lists of all nodes. A list that loses its last issue is removed.
 * @param lists - The issues each node shows, changed in place.
 * @param replace - The replacement of an issue, as in `replaceHeldIssues`.
 * @returns The nodes whose lists changed.
 */
export function replaceListedIssues<Self, Issue>(
  lists: Map<Self, readonly Issue[]> | undefined,
  replace: (issue: Issue) => Issue | null | undefined,
): Set<Self> {
  const changed = new Set<Self>();
  if (!lists) return changed;
  for (const [node, list] of lists) {
    const next = replaceHeldIssues(list, replace);
    if (!next) continue;
    if (next.length) lists.set(node, next);
    else lists.delete(node);
    changed.add(node);
  }
  return changed;
}
