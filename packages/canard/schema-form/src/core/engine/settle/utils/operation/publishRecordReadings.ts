import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import {
  captureFieldNodeChange,
  updateFieldNodeNameAndPath,
} from '../../../record';
import type { FieldNodeRecord } from '../../../record';
import type { InstanceId } from '../../types/address';
import type { SettlementContext } from '../../types/settlement';
import type { SettlementState } from '../../types/settlementState';
import type { PublishedReadings } from '../../types/solvedState';
import { createChildNode } from '../compute/createChildNode';
import { detachPerishedNode } from '../transition/utils/detachPerishedNode';
import { indexLiveRecords } from './indexLiveRecords';
import { publishRecordChildren } from './publishRecordChildren';
import { publishRecordField } from './publishRecordField';
import { recordBinding } from './recordBinding';

/**
 * Publish a committed reading without recomputing conditions or applying a write.
 * @param state - Committed source and lifetime records
 * @param previous - Previous live lifetimes used to retain public references
 * @param published - Readings of the checkpoint selected at this boundary
 * @param context - Synchronous edge workspace holding the previous public readings
 * @param isWholeLoad - Bind the reused public shape by place after the load creates fresh lifetimes
 * @returns Surviving public records for interaction delivery
 */
export function publishRecordReadings<Self extends FieldNodeRecord<Self>>(
  state: SettlementState,
  previous: PublishedReadings,
  published: PublishedReadings,
  context: SettlementContext<Self>,
  isWholeLoad = false,
): ReadonlyMap<InstanceId, Self> {
  const { root } = context;
  const prior = indexLiveRecords(root);
  const survivors = new Map<InstanceId, Self>();
  const children = new Map<Self, Self[]>();
  const replacements = isWholeLoad
    ? new Map(
        [...published.fields.values()].map(({ slot, instance }) => [
          slot,
          instance,
        ]),
      )
    : undefined;
  for (const [instance, field] of previous.fields) {
    const node = prior.get(joinPointer(field.path.map(String)));
    if (!node) continue;
    const next = replacements
      ? replacements.get(field.slot)
      : published.fields.has(instance)
        ? instance
        : undefined;
    if (next !== undefined) survivors.set(next, node);
    else if (node !== root) {
      detachPerishedNode(node, context);
      context.exitedNodes.add(node);
    }
  }
  for (const [instance, field] of published.fields) {
    const parent =
      field.parent === undefined ? undefined : survivors.get(field.parent);
    const retained = survivors.get(instance);
    const binding = !retained && parent && recordBinding(parent, field, state);
    const node = !field.path.length
      ? root
      : (retained ??
        (parent && binding ? createChildNode(parent, binding) : undefined));
    if (!node) continue;
    if (!retained) context.enteredNodes.add(node);
    const name = String(field.path.at(-1) ?? '');
    if (
      parent &&
      (node.name !== name ||
        node.__parent__ !== parent ||
        node.path !== joinPointer(field.path.map(String)))
    ) {
      const previous = node.path;
      updateFieldNodeNameAndPath(node, name, parent);
      if (node.path !== previous)
        context.pathChanges.push({ node, previous, current: node.path });
    }
    if (parent) {
      const siblings = children.get(parent);
      if (siblings) siblings.push(node);
      else children.set(parent, [node]);
    }
    survivors.set(instance, node);
    publishRecordField(
      node,
      field,
      field.slot === undefined ? undefined : state.sources.get(field.slot),
      context,
    );
  }
  for (const node of survivors.values())
    if (node.behavior.type !== 'virtual')
      publishRecordChildren(node, children.get(node) ?? [], context);
  for (const node of survivors.values())
    if (node.behavior.type === 'virtual') {
      const host = node.__parent__;
      const members = (node.blueprintNode.fields ?? []).flatMap((name) => {
        const member = host?.__childrenByName__?.[name];
        return member ? [member] : [];
      });
      publishRecordChildren(node, members, context);
    }
  if (published.fields.size === 0) {
    root.isActive = captureFieldNodeChange(root, 'isActive', false);
    root.__value__ = captureFieldNodeChange(
      root,
      '__value__',
      published.output,
    );
    root.__outputValue__ = captureFieldNodeChange(
      root,
      '__outputValue__',
      published.output,
    );
    publishRecordChildren(root, [], context);
    context.changedNodes.add(root);
  }
  return survivors;
}
