import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { HeldVerdict, VerdictPlace } from '../../../../structures/record';
import { isCanonicalArrayIndex } from '../../../../foundations/utils/paths/isCanonicalArrayIndex';
import { endVerdict } from './endVerdict';
import { listHeldIssues } from './listHeldIssues';
import { openVerdictPlace } from './openVerdictPlace';

/**
 * Move what validations said of the items of a list with the items. It follows the positions and not the nodes, because an item without
 * a field moves as well, and one that comes under another declaration gets another node.
 * @param verdict - What the form keeps.
 * @param path - Address of the list.
 * @param moveIndex - Gives the position of an item now, or undefined for one that is gone.
 */
export const moveVerdictItems = (
  { root }: HeldVerdict,
  path: string,
  moveIndex: (index: number) => number | undefined,
): void => {
  if (!root.children.size) return;
  const list = openVerdictPlace(root, path);
  const items = [...list.children.values()].filter(({ name }) =>
    isCanonicalArrayIndex(name),
  );
  const nextIndexByItem = new Map(
    items.map((item) => [item, moveIndex(Number(item.name))]),
  );
  for (const { name } of items) list.children.delete(name);
  for (const [item, index] of nextIndexByItem) {
    if (index === undefined) {
      endVerdict(listHeldIssues(item));
      continue;
    }
    const name = String(index);
    list.children.set(name, item);
    if (item.name === name) continue;
    item.name = name;
    readdressIssues(item, appendSegment(path, name));
  }
};

/** Show the issues of a place and of all below it with the address they have now. */
const readdressIssues = (place: VerdictPlace, path: string): void => {
  for (const issue of place.issues)
    issue.shownIssue =
      issue.givenIssue.dataPath === path
        ? issue.givenIssue
        : { ...issue.givenIssue, dataPath: path };
  for (const child of place.children.values())
    readdressIssues(child, appendSegment(path, child.name));
};
