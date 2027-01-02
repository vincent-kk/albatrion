import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

/**
 * Replace what the nodes show.
 * @param lists - The issues each node shows, changed in place. A list that stays equal stays the same object.
 * @param heldIssues - What each node has to show, as the form keeps it; every other node shows nothing.
 * @param formerLists - What nodes showed at the last delivery; gains the list of each node that changes for the first time since.
 */
export const replaceShownLists = <Key, Issue>(
  lists: Map<Key, readonly Issue[]>,
  heldIssues: ReadonlyMap<Key, readonly { readonly shownIssue: Issue }[]>,
  formerLists: Map<Key, readonly Issue[]>,
): void => {
  for (const [node, list] of lists) {
    if (heldIssues.has(node)) continue;
    if (!formerLists.has(node)) formerLists.set(node, list);
    lists.delete(node);
  }
  for (const [node, issues] of heldIssues) {
    const list: readonly Issue[] = lists.get(node) ?? EMPTY_ARRAY;
    const isEqual =
      list.length === issues.length &&
      issues.every(({ shownIssue }, index) => shownIssue === list[index]);
    if (isEqual) continue;
    if (!formerLists.has(node)) formerLists.set(node, list);
    lists.set(
      node,
      issues.map(({ shownIssue }) => shownIssue),
    );
  }
};
