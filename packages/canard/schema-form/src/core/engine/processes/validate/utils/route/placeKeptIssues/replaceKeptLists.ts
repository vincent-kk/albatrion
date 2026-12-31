import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { ValidationIssue } from '../../../types/issue';
import { orderIssues } from '../orderIssues';

/**
 * Replace the issues of some places in the lists of all nodes.
 * @param lists - The issues each node shows, changed in place; a list that stays equal stays the same object.
 * @param groups - The issues of those places by the node that shows them now.
 * @param isPlaced - Whether an issue tells of one of those places.
 * @param effective - All issues in effect, whose order the lists keep.
 * @param former - Gains the list of each changed node that it does not have yet.
 */
export const replaceKeptLists = <Key, Issue>(
  lists: Map<Key, readonly Issue[]>,
  groups: ReadonlyMap<Key, readonly Issue[]>,
  isPlaced: (issue: Issue) => boolean,
  effective: readonly ValidationIssue[],
  former: Map<Key, readonly Issue[]>,
): void => {
  for (const node of new Set([...lists.keys(), ...groups.keys()])) {
    const list: readonly Issue[] = lists.get(node) ?? EMPTY_ARRAY;
    const kept = list.filter((issue) => !isPlaced(issue));
    const placed = groups.get(node) ?? EMPTY_ARRAY;
    const next =
      kept.length && placed.length
        ? orderIssues([...kept, ...placed], effective)
        : [...kept, ...placed];
    if (primitiveArrayEqual(list, next)) continue;
    if (!former.has(node)) former.set(node, list);
    if (next.length) lists.set(node, next);
    else lists.delete(node);
  }
};
