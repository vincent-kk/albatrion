import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type {
  HeldVerdict,
  IssueChanges,
  VerdictPlace,
} from '../../../../structures/record';
import { isCanonicalArrayIndex } from '../../../../foundations/utils/paths/isCanonicalArrayIndex';
import { endVerdict } from './endVerdict';
import { findVerdictPlace } from './findVerdictPlace';
import { listHeldIssues } from './listHeldIssues';
import { readdressIssues } from './moveVerdictItems/readdressIssues';

/**
 * Move what validations said of the items of a list with the items. It follows the positions and not the nodes, because an item without
 * a field moves as well, and one that comes under another declaration gets another node.
 * @param verdict - What the form keeps.
 * @param path - Address of the list.
 * @param moveIndex - Gives the position of an item now, or undefined for one that is gone.
 * @param movedIssues - Gains the issues that move, as they were shown before.
 */
export const moveVerdictItems = <Self>(
  { root }: HeldVerdict,
  path: string,
  moveIndex: (index: number) => number | undefined,
  movedIssues: IssueChanges<Self>['movedIssues'],
): void => {
  const list = findVerdictPlace(root, path);
  if (!list) return;
  const items = [...list.children.values()].filter(({ name }) =>
    isCanonicalArrayIndex(name),
  );
  for (const { name } of items) list.children.delete(name);
  const moved: VerdictPlace[] = [];
  for (const item of items) {
    const index = moveIndex(Number(item.name));
    if (index === undefined) endVerdict(listHeldIssues(item));
    else {
      const name = String(index);
      list.children.set(name, item);
      if (item.name !== name) moved.push(item);
      item.name = name;
    }
  }
  for (const item of moved)
    readdressIssues(item, appendSegment(path, item.name), movedIssues);
};
