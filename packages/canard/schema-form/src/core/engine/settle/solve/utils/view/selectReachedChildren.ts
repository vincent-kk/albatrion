import { appendSegment, readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';

import { comparePosition } from '../../../utils/order/comparePosition';
import type { ProjectedField } from '../../types/projectedField';
import { readPublicChildCount } from '../projection/utils/readPublicChildCount';
import { selectProjectedChildren } from '../projection/utils/selectProjectedChildren';
import type { JournalNode } from './indexJournal';
import type { FrameReach } from './readFrameReach';

/** A child the view reaches, with the journal index node at its pointer. */
export interface ReachedChild {
  readonly field: ProjectedField;
  readonly node: JournalNode | null;
}

/**
 * Select the children the view reaches below an occurrence whose children are not all due, in rank
 * order: the children at or above a journal pointer, and the array items the frame rule forces. A
 * child is looked up only when fewer child tokens are named than the occurrence has children;
 * otherwise the child list is read, so a freshly assembled object, whose children the journal all
 * names, is never asked for a route index.
 * @param field - The reached occurrence
 * @param node - The journal index node at its pointer, or null when the journal names nothing below it
 * @param reach - The frame rule's verdict; undefined when no child is forced
 * @returns The reached children and whether some public child was left unreached
 */
export function selectReachedChildren(
  field: ProjectedField,
  node: JournalNode | null,
  reach: Exclude<FrameReach, true>,
): { children: ReachedChild[]; hasUnrouted: boolean } {
  const count = readPublicChildCount(field);
  const first = reach?.first ?? 0;
  const end = reach?.end ?? 0;
  const isForcedAt = (segment: string | undefined) => {
    const index = Number(segment);
    return segment !== undefined && Number.isInteger(index) && index >= first && index < end;
  };
  const named = node?.children;
  const reached = new Map<ProjectedField, ReachedChild>();
  if ((named?.size ?? 0) >= count) {
    const depth = node?.depth ?? 0;
    for (const child of field.children) {
      const segment = readFormattedPointerSegment(child.pointer, depth);
      const childNode = segment === undefined ? node : named?.get(segment) ?? null;
      if (childNode || isForcedAt(segment)) reached.set(child, { field: child, node: childNode });
    }
    return { children: [...reached.values()], hasUnrouted: reached.size < count };
  }
  const routeTo = (pointer: string, childNode: JournalNode | null) => {
    for (const child of selectProjectedChildren(field, pointer, 'public')) {
      if (child.pointer !== pointer && child.pointer !== field.pointer) continue;
      const own = child.pointer === pointer ? childNode : node;
      reached.set(child, { field: child, node: reached.get(child)?.node ?? own });
    }
  };
  for (const childNode of named?.values() ?? []) routeTo(childNode.pointer, childNode);
  for (let index = first; index < end; index++)
    if (!named?.has(String(index))) routeTo(appendSegment(field.pointer, index), null);
  const children = [...reached.values()];
  if (children.length > 1)
    children.sort((left, right) => comparePosition(left.field.rank, right.field.rank));
  return { children, hasUnrouted: reached.size < count };
}
