import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import {
  captureControlledPropertyBaseline,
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
 * Publish a solved or diagnostic reading and retire records against the committed baseline.
 * @param state - Committed source and lifetime records
 * @param previous - Previous public reading, which may omit committed lifetimes
 * @param published - Readings of the checkpoint selected at this boundary
 * @param context - Synchronous edge workspace holding the previous public readings
 * @param previousLoadBaseline - Prior committed places, supplied when a whole load creates fresh lifetimes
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
  previousLoadBaseline: PublishedReadings | undefined,
  previousSnapshot: unknown,
  screen?: InputScreenMember,
): ReadonlyMap<InstanceId, Self> {
  const { root } = context;
  const { runtime } = root;
  const isWholeLoad = previousLoadBaseline !== undefined;
  const committedFields = state.baseline.fields;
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
    const next = replacements
      ? takeLoadedRecord(node, field.slot)
      : after?.instance;
    if (next !== undefined) survivors.set(next, node);
    else if (node !== root) {
      if (!isWholeLoad && committedFields.has(instance)) {
        node.isActive = captureFieldNodeChange(node, 'isActive', false);
        context.changedNodes.add(node);
        (runtime.suspendedRecords ??= new Map()).set(instance, node);
      } else retired.push(node);
    }
  }
  const { suspendedRecords } = runtime;
  if (suspendedRecords && (isWholeLoad || state.diagnostic === undefined))
    for (const [instance, node] of suspendedRecords) {
      if (!isWholeLoad && committedFields.has(instance)) continue;
      suspendedRecords.delete(instance);
      const place = previousLoadBaseline?.fields.get(instance);
      const next =
        replacements && place ? takeLoadedRecord(node, place.slot) : undefined;
      if (next !== undefined) survivors.set(next, node);
      else retired.push(node);
    }
  for (const node of retired) {
    retirePublishedChild(node, context, previousSnapshot);
    context.exitedNodes.add(node);
  }
  for (const [instance, field] of published.fields) {
    const parent =
      field.parent === undefined ? undefined : survivors.get(field.parent);
    const current = survivors.get(instance);
    if (screen && !current && !previous.fields.has(instance))
      screen.previousFields.set(instance, undefined);
    const suspended = suspendedRecords?.get(instance);
    if (suspended) suspendedRecords?.delete(instance);
    const retained = current ?? suspended;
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
    if (
      retained &&
      field.strategy !== undefined &&
      field.strategy !== retained.behavior.strategy
    ) {
      (context.previousStrategies ??= new Map()).set(
        node,
        retained.behavior.strategy,
      );
      context.changedNodes.add(node);
    }
    if (retained || field.selectedTemplate || field.strategy)
      bindSelectedTemplate(
        node,
        field.selectedTemplate ?? state.blueprint.nodes[field.template],
        typeof field.path.at(-1) === 'number',
        field.strategy,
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
        captureControlledPropertyBaseline(
          node,
          node.runtime.misfitPaths.has(previous),
        );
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
  if (suspendedRecords?.size === 0) runtime.suspendedRecords = undefined;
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

  /** Claim a compatible loaded lifetime under the same retained owner. */
  function takeLoadedRecord(
    node: Self,
    slot: string | undefined,
  ): InstanceId | undefined {
    if (!replacements) return undefined;
    const instance = takeLoadedInstance(replacements, slot);
    const field =
      instance === undefined ? undefined : published.fields.get(instance);
    if (!field) return undefined;
    const template =
      field.selectedTemplate ?? state.blueprint.nodes[field.template];
    if (node.blueprintNode.kind !== template.kind) return undefined;
    if (
      field.parent !== undefined &&
      survivors.get(field.parent) !== node.__parent__
    )
      return undefined;
    return instance;
  }
}

/**
 * Claim the loaded lifetime for one previously occupied place.
 * @param replacements - Unclaimed lifetimes indexed by their loaded place
 * @param slot - Place that the old lifetime occupied
 * @returns The lifetime installed at that place, if available
 */
function takeLoadedInstance(
  replacements: Map<string | undefined, InstanceId>,
  slot: string | undefined,
): InstanceId | undefined {
  const instance = replacements.get(slot);
  replacements.delete(slot);
  return instance;
}
