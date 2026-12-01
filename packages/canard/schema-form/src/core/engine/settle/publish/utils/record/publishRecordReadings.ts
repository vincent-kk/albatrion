import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import {
  captureFieldNodeChange,
  updateFieldNodeNameAndPath,
} from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import type { Publication } from '../../../../record';
import { sameValue } from '../../../../utils/compute/sameValue';
import type { InstanceId } from '../../../types/address';
import type { SettlementState } from '../../../types/settlementState';
import type { PublishedReadings } from '../../../types/solvedState';
import { indexLiveRecords } from '../../../utils/readings/indexLiveRecords';
import { readSourceAt } from '../../../utils/sources/readSourceAt';
import type { InputScreenMember } from '../../types/inputScreen';
import { bindSelectedTemplate } from './bindSelectedTemplate';
import { createPublishedChild } from './createPublishedChild';
import { publishRecordChildren } from './publishRecordChildren';
import { publishRecordField } from './publishRecordField';
import { readRecordSource } from './readRecordSource';
import { recordBinding } from './recordBinding';
import { recordInputScreenField } from './recordInputScreenField';
import { relocateRetiredRecords } from './relocateRetiredRecords';
import { retirePublishedChild } from './retirePublishedChild';
import { reusePublishedValue } from './reusePublishedValue';

/**
 * Publish a committed reading without recomputing conditions or applying a write.
 * @param state - Committed source and lifetime records
 * @param previous - Previous live lifetimes used to retain public references
 * @param published - Readings of the checkpoint selected at this boundary
 * @param context - Synchronous edge workspace holding the previous public readings
 * @param isWholeLoad - Bind the reused public shape by place after the load creates fresh lifetimes
 * @param previousSnapshot - Aligned load snapshot of the preceding commit, kept by retired records
 * @param screen - Optional screen observations to collect during normal publication visits
 * @returns Surviving public records for interaction delivery
 * @throws Error when a live field cannot be bound to a public record
 */
export function publishRecordReadings<Self extends FieldNodeRecord<Self>>(
  state: SettlementState,
  previous: PublishedReadings,
  published: PublishedReadings,
  context: Publication<Self>,
  isWholeLoad: boolean,
  previousSnapshot: unknown,
  screen?: InputScreenMember,
): ReadonlyMap<InstanceId, Self> {
  const { root } = context;
  const prior = indexLiveRecords(root);
  const survivors = new Map<InstanceId, Self>();
  const children = new Map<Self, Self[]>();
  const branches = new Set<Self>();
  const replacements = isWholeLoad
    ? new Map(
        [...published.fields.values()].map(({ slot, instance }) => [
          slot,
          instance,
        ]),
      )
    : undefined;
  const retired: Self[] = [];
  for (const [instance, field] of previous.fields) {
    const after = published.fields.get(instance);
    if (screen) recordInputScreenField(screen, field, after);
    const node = prior.get(joinPointer(field.path.map(String)));
    if (!node) continue;
    const next = replacements?.get(field.slot);
    const selected = replacements
      ? next === undefined
        ? undefined
        : published.fields.get(next)
      : after;
    if (
      selected &&
      (node === root ||
        bindSelectedTemplate(
          node,
          state.blueprint.nodes[selected.template],
          typeof selected.path.at(-1) === 'number',
        ))
    )
      survivors.set(selected.instance, node);
    else if (node !== root) {
      retirePublishedChild(node, context, previousSnapshot);
      context.exitedNodes.add(node);
      retired.push(node);
    }
  }
  for (const [instance, field] of published.fields) {
    const parent =
      field.parent === undefined ? undefined : survivors.get(field.parent);
    const retained = survivors.get(instance);
    if (screen && !retained && !previous.fields.has(instance))
      screen.previousFields.set(instance, undefined);
    const binding = !retained && parent && recordBinding(field);
    const node = !field.path.length
      ? root
      : (retained ??
        (parent && binding
          ? createPublishedChild(
              parent,
              binding,
              typeof field.path.at(-1) === 'number',
            )
          : undefined));
    if (!node)
      throw new Error(
        `Live field ${joinPointer(field.path.map(String))} has no public node binding (template ${field.template})`,
      );
    if (!retained || (isWholeLoad && !previous.fields.has(instance)))
      context.enteredNodes.add(node);
    const name = String(field.path.at(-1) ?? '');
    if (
      parent &&
      (node.name !== name ||
        node.__parent__ !== parent ||
        node.path !== joinPointer(field.path.map(String)))
    ) {
      const previous = node.path;
      updateFieldNodeNameAndPath(node, name, parent);
      if (node.path !== previous) {
        node.runtime.misfitPaths.delete(previous);
        context.pathChanges.push({ node, previous, current: node.path });
      }
    }
    if (parent) {
      const siblings = children.get(parent);
      if (siblings) siblings.push(node);
      else children.set(parent, [node]);
    }
    survivors.set(instance, node);
    if (field.hasChildLayout) branches.add(node);
    publishRecordField(node, field, state, context);
  }
  if (retired.length && !isWholeLoad) relocateRetiredRecords(retired);
  for (const node of survivors.values())
    if (node.behavior.type !== 'virtual')
      publishRecordChildren(
        node,
        children.get(node) ?? [],
        context,
        branches.has(node),
      );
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
    const source = readRecordSource(
      state,
      readSourceAt(state.sources, state.blueprint.root, []),
    );
    if (!sameValue(root.source, source)) {
      root.source = source;
      context.changedSource.add(root.path);
      if (root === context.target)
        context.sourceKinds.set(root.path, context.kind);
    }
    root.isActive = captureFieldNodeChange(root, 'isActive', false);
    root.__value__ = captureFieldNodeChange(
      root,
      '__value__',
      reusePublishedValue([root.__value__], published.output),
    );
    root.__outputValue__ = captureFieldNodeChange(
      root,
      '__outputValue__',
      reusePublishedValue(
        [root.__outputValue__, root.__value__],
        published.output,
      ),
    );
    publishRecordChildren(root, [], context);
    context.changedNodes.add(root);
  }
  return survivors;
}
