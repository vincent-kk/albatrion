import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { captureFieldNodeChange } from '../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { FIELD_RECORD_CHILDREN } from '../../constants/fieldRecordProperty';
import { markJsonSchemaStale } from './markJsonSchemaStale';
import { recordChildOrders } from './publishRecordChildren/recordChildOrders';

/**
 * Publish the members of a branch in own-key order, retaining an identical child list.
 * @param node - The branch whose child links changed.
 * @param members - Its members in contract layout order.
 * @param delivery - The current publication.
 * @param hasLayout - Whether the reading offers child links.
 */
export function publishRecordChildren<Self extends FieldNodeRecord<Self>>(
  node: Self, members: readonly Self[], delivery: Publication<Self>, hasLayout: boolean,
): void {
  const { children, __childrenByName__: previous } = node;
  if (!hasLayout) {
    if (children === null) return;
    recordChildOrders.delete(node);
    node.__childrenByName__ = null;
    node.children = captureFieldNodeChange(node, FIELD_RECORD_CHILDREN, null);
    markJsonSchemaStale(node);
    delivery.changedNodes.add(node);
    return;
  }
  const byName: Record<string, Self> = Object.create(null);
  for (const member of members) byName[member.name] = member;
  const ordered = node.behavior.type === NODE_TYPE_VIRTUAL ? members : Object.values(byName);
  if (children && children.length === ordered.length && sameChildren(children, previous, ordered)) {
    recordChildOrders.set(node, ordered);
    return;
  }
  node.__childrenByName__ = byName;
  recordChildOrders.set(node, ordered);
  node.children = captureFieldNodeChange(node, FIELD_RECORD_CHILDREN, [...ordered]);
  markJsonSchemaStale(node);
  delivery.changedNodes.add(node);
}

/** Compare order, identity and key lookup without invoking a callback per member. */
function sameChildren<Self extends FieldNodeRecord<Self>>(children: readonly Self[], previous: Record<string, Self> | null, ordered: readonly Self[]): boolean {
  for (let orderedIndex = 0; orderedIndex < ordered.length; orderedIndex++) {
    const member = ordered[orderedIndex];
    if (children[orderedIndex] !== member || previous?.[member.name] !== member) return false;
  }
  return true;
}
