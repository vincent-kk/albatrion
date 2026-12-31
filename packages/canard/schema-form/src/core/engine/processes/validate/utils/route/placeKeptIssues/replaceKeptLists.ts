import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

/**
 * Replace the issues of some places in the lists of all nodes.
 * @param lists - The issues each node shows, changed in place; a list that stays equal stays the same object.
 * @param groups - The issues of those places by the node that shows them now.
 * @param isPlaced - Whether an issue tells of one of those places.
 * @returns The nodes whose lists changed.
 */
export const replaceKeptLists = <Key, Issue>(
  lists: Map<Key, readonly Issue[]>,
  groups: ReadonlyMap<Key, readonly Issue[]>,
  isPlaced: (issue: Issue) => boolean,
): Set<Key> => {
  const changed = new Set<Key>();
  for (const node of new Set([...lists.keys(), ...groups.keys()])) {
    const list: readonly Issue[] = lists.get(node) ?? EMPTY_ARRAY;
    const next = [
      ...list.filter((issue) => !isPlaced(issue)),
      ...(groups.get(node) ?? EMPTY_ARRAY),
    ];
    if (primitiveArrayEqual(list, next)) continue;
    if (next.length) lists.set(node, next);
    else lists.delete(node);
    changed.add(node);
  }
  return changed;
};
