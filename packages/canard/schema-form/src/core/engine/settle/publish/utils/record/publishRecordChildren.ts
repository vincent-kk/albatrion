import type { Dictionary } from '@aileron/declare';

import { captureFieldNodeChange } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import type { Publication } from '../../../../record';

/**
 * Reuse a published child collection when it still denotes the same records.
 * A real branch lists its children in the own-key order of its name dictionary, so integer-like
 * names come first in ascending order; a virtual group keeps its authored member order.
 * @param node - Real or virtual branch with its committed member list
 * @param members - Owned children in publication order or the resolved aliases of a virtual group
 * @param context - Delivery workspace that observes structural changes
 * @param hasLayout - Whether the solved field provides children
 */
export function publishRecordChildren<Self extends FieldNodeRecord<Self>>(
  node: Self,
  members: readonly Self[],
  context: Publication<Self>,
  hasLayout = true,
): void {
  const { children, __childrenByName__: previous } = node;
  if (!hasLayout) {
    if (children === null) return;
    node.__childrenByName__ = null;
    node.children = captureFieldNodeChange(node, 'children', null);
    context.changedNodes.add(node);
    return;
  }
  const byName: Dictionary<Self> = Object.create(null);
  for (const member of members) byName[member.name] = member;
  const ordered =
    node.behavior.type === 'virtual' ? members : Object.values(byName);
  if (
    children?.length === ordered.length &&
    ordered.every(
      (member, index) =>
        member === children[index] && previous?.[member.name] === member,
    )
  )
    return;
  node.__childrenByName__ = byName;
  node.children = captureFieldNodeChange(node, 'children', ordered);
  context.changedNodes.add(node);
}
