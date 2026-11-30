import type { Dictionary } from '@aileron/declare';

import { captureFieldNodeChange } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import type { SettlementContext } from '../../../types/settlement';

/**
 * Reuse a published child collection when it still denotes the same records.
 * @param node - Real or virtual branch with its committed member list
 * @param members - Owned children or the resolved aliases of a virtual group
 * @param context - Delivery workspace that observes structural changes
 */
export function publishRecordChildren<Self extends FieldNodeRecord<Self>>(
  node: Self,
  members: readonly Self[],
  context: SettlementContext<Self>,
): void {
  const { children, __childrenByName__: previous } = node;
  if (!children) return;
  if (
    children.length === members.length &&
    members.every(
      (member, index) =>
        member === children[index] && previous?.[member.name] === member,
    )
  )
    return;
  const byName: Dictionary<Self> = Object.create(null);
  for (const member of members) byName[member.name] = member;
  node.__childrenByName__ = byName;
  node.children = captureFieldNodeChange(node, 'children', members);
  context.changedNodes.add(node);
  context.shapeDirtyPaths.add(node.path);
}
