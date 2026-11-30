import { isArray } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { getItemEntries } from '../../../../blueprint';
import type { BlueprintChildEntry } from '../../../../blueprint';
import { visitFieldNodes } from '../../../../navigation';
import type {
  ArrayArrangePlan,
  Distribution,
  FieldNodeRecord,
} from '../../../../record';
import {
  captureFieldNodeChange,
  updateFieldNodeNameAndPath,
} from '../../../../record';
import type { SettlementContext } from '../../../types/settlement';
import { createChildNode } from '../../../utils/compute/createChildNode';
import { captureDetachedFieldNodeReads } from '../../../utils/detached/captureDetachedFieldNodeReads';
import { getGateRegistry } from '../../../utils/gates/getGateRegistry';
import { arrayExtras } from '../../../utils/input/arrayExtras';
import { markWrite } from '../../../utils/input/markWrite';
import { getLoadValue } from '../../../utils/loadValues/getLoadValue';
import { setLoadValue } from '../../../utils/loadValues/setLoadValue';
import { getRetainedChildEntry } from '../../../utils/slots/getRetainedChildEntry';
import { markSlotChange } from '../../../utils/slots/markSlotChange';
import { readSourceTree } from '../../../utils/slots/readSourceTree';
import { rekeyArraySlotBindings } from '../../../utils/slots/rekeyArraySlotBindings';
import { replayMovedSource } from '../../../utils/slots/replayMovedSource';
import { queueValidationIssueMoves } from '../../../utils/validation/queueValidationIssueMoves';
import type { ArrayPathMove } from '../rekey/rekeyArrayRuntimePaths';
import { rekeyArrayRuntimePaths } from '../rekey/rekeyArrayRuntimePaths';
import { applyArrayTail } from './applyArrayTail';
import { canApplyArrayTail } from './canApplyArrayTail';

/** Annotates the lazily created `__inactiveSlots__`; an argument-less `new Map()` would be `Map<any, any>`. */
type InactiveSlots<Self> = Map<BlueprintChildEntry, Self>;
/** Annotates the lazily created `rekeyedArrayMoves`; an argument-less `new Map()` would be `Map<any, any>`. */
type RekeyedArrayMoves<Self> = Map<
  Self,
  readonly { previous: string; current?: string }[]
>;

/**
 * Apply a branch plan before calculation while paths are free to change.
 * The host's source tree is composed only when a slot reads it: extras, a whole source, or a removed or retained slot without a live node.
 * @param host - Live array occurrence whose positions the plan replaces
 * @param plan - Pure source-position proposal from the array behavior
 * @param context - One settlement's `enteredNodes`, `perishedNodes` and changed-path facts
 * @returns Last committed value of a removed position, if requested
 */
export const applyArraySlots = <Self extends FieldNodeRecord<Self>>(
  host: Self,
  plan: Extract<ArrayArrangePlan, { kind: 'slots' }>,
  context: SettlementContext<Self>,
): unknown => {
  if (canApplyArrayTail(host, plan)) return applyArrayTail(host, plan, context);
  const oldCount = host.__itemCount__;
  const oldItems = host.__childrenByName__ ?? {};
  // With an item template and no tuple positions, extras or whole source, only a slot without a live node reads source.
  let sourceSlots =
    host.source === undefined &&
    host.blueprintNode.item &&
    !host.blueprintNode.prefixItems?.length &&
    host.extras === undefined
      ? undefined
      : readSourceSlots(host, context);
  const snapshot = getLoadValue(host.runtime.loadSnapshot, host.path);
  const oldSnapshot = isArray(snapshot) ? snapshot : [];
  const removedIndex =
    plan.result.source === 'removed' ? plan.result.index : -1;
  const removedItem = oldItems['' + removedIndex];
  const removed =
    removedIndex < 0
      ? undefined
      : removedItem
        ? removedItem.__value__
        : (sourceSlots ??= readSourceSlots(host, context))[removedIndex];
  const registry = getGateRegistry(host.runtime);
  if (context.hasGates) {
    for (const item of host.children ?? []) registry.remove(item);
    registry.releaseSlotEdges(host, plan.slots.length, oldCount);
  }
  const nextItems: Dictionary<Self> = Object.create(null);
  const nextSource: unknown[] = [];
  const nextSnapshot: unknown[] = [];
  const reused = new Set<Self>();
  const created: { node: Self; value: unknown; isMoved: boolean }[] = [];
  let deferred = false;
  const destinations = new Map<number, number>();
  const candidateMoves = host.blueprintNode.hasCandidateDescendants === true;
  for (let index = 0; index < plan.slots.length; index++) {
    const slot = plan.slots[index];
    const from = 'from' in slot ? slot.from : undefined;
    const value = 'value' in slot ? slot.value : sourceSlots?.[slot.from];
    nextSource.push(value);
    nextSnapshot.push('value' in slot ? slot.value : oldSnapshot[slot.from]);
    const candidates = getItemEntries(host.blueprintNode, index);
    const sourceCandidates =
      from !== undefined && candidateMoves
        ? getItemEntries(host.blueprintNode, from)
        : undefined;
    let isMoved = false;
    if (from !== undefined && candidateMoves) {
      isMoved = candidates.length > 1;
      if (!isMoved)
        for (const candidate of candidates)
          if (candidate.node.hasCandidateDescendants) {
            isMoved = true;
            break;
          }
      if (!isMoved && sourceCandidates) {
        isMoved = sourceCandidates.length > 1;
        if (!isMoved)
          for (const candidate of sourceCandidates)
            if (candidate.node.hasCandidateDescendants) {
              isMoved = true;
              break;
            }
      }
    }
    if (from !== undefined && isMoved) destinations.set(from, index);
    const entry = candidates[0];
    if (!entry && !isMoved) continue;
    const old = from === undefined ? undefined : oldItems['' + from];
    if (old) {
      let compatible = false;
      for (const candidate of candidates)
        if (old.blueprintNode === candidate.node) {
          compatible = true;
          break;
        }
      if (compatible) {
        nextItems['' + index] = old;
        reused.add(old);
        if (from !== undefined && !isMoved) destinations.set(from, index);
        continue;
      }
    }
    const source =
      from === undefined || sourceSlots
        ? value
        : (sourceSlots = readSourceSlots(host, context))[from];
    if (from !== undefined && !old && !isMoved) destinations.set(from, index);
    if (old && isMoved) {
      const binding = getRetainedChildEntry(host, old.name, old.blueprintNode);
      if (binding) {
        markSlotChange(host, binding, old, context);
        const slots: InactiveSlots<Self> = (host.__inactiveSlots__ ??=
          new Map());
        slots.set(binding, old);
      }
    }
    if (!entry) continue;
    if (candidates.length > 1) {
      nextSource[index] = source;
      deferred = true;
      continue;
    }
    const node = createChildNode(host, entry);
    nextItems['' + index] = node;
    created.push({ node, value: source, isMoved });
  }
  const moves: ArrayPathMove[] = [];
  for (let index = 0; index < oldCount; index++) {
    const item = oldItems['' + index];
    const current = destinations.get(index);
    moves.push({
      previous: appendSegment(host.path, index),
      current:
        current === undefined ? undefined : appendSegment(host.path, current),
    });
    if (!item || reused.has(item)) continue;
    context.perishedNodes.add(item);
    visitFieldNodes(
      item,
      (departing) => {
        if (departing.__detachedReads__ === undefined)
          captureDetachedFieldNodeReads(departing, {
            outputValue: context.previousOutputValue,
            context: context.previousContext,
            schema: departing.__schema__.schema,
          });
      },
      { isOwned: true },
    );
  }
  rekeyArraySlotBindings(host, moves, context);
  const issueOwners = rekeyArrayRuntimePaths(host.runtime, host.path, moves);
  if (issueOwners) queueValidationIssueMoves(host.rootNode, issueOwners);
  if (candidateMoves) {
    const arrayMoves: RekeyedArrayMoves<Self> = (context.rekeyedArrayMoves ??=
      new Map());
    arrayMoves.set(host, moves);
  }
  for (const [name, item] of Object.entries(nextItems)) {
    if (!reused.has(item) || item.name === name) continue;
    visitFieldNodes(
      item,
      (descendant) => {
        const previous = descendant.path;
        updateFieldNodeNameAndPath(
          descendant,
          descendant === item ? name : descendant.name,
          descendant === item ? host : descendant.__parent__,
        );
        context.pathChanges.push({
          node: descendant,
          previous,
          current: descendant.path,
        });
        if (
          descendant.__inactiveSlots__?.size ||
          descendant.__inactiveSlotOverlays__?.size ||
          descendant.__inactiveSlotChildren__?.size
        )
          (descendant.runtime.slotDirtyHosts ??= new Set()).add(descendant);
        context.dirtyPaths.add(descendant.path);
        if (descendant.behavior.strategy === 'branch')
          context.shapeDirtyPaths.add(descendant.path);
        context.changedNodes.add(descendant);
      },
      { isOwned: true },
    );
  }
  host.__itemCount__ = plan.slots.length;
  host.source = undefined;
  host.extras = arrayExtras(host, nextSource);
  host.__childrenByName__ = nextItems;
  host.children = captureFieldNodeChange(
    host,
    'children',
    Object.values(nextItems),
  );
  context.arrayCounts.set(host, oldCount);
  context.changedSource.add(host.path);
  context.changedNodes.add(host);
  context.dirtyPaths.add(host.path);
  context.shapeDirtyPaths.add(host.path);
  if (deferred) {
    const distribution: Distribution = {
      input: nextSource,
      isWhole: false,
      isAutomatic: false,
    };
    context.distributedInputs.set(host, {
      ...distribution,
      shouldPreserveLatent: true,
    });
  }
  for (const { node, value, isMoved } of created) {
    context.enteredNodes.add(node);

    if (isMoved) replayMovedSource(node, value, context);
    else markWrite(node, value, context);
  }
  if (context.hasGates)
    for (const item of host.children)
      visitFieldNodes(
        item,
        (node) => {
          registry.register(node);
        },
        { isOwned: true },
      );
  host.runtime.loadSnapshot = setLoadValue(
    host.runtime.loadSnapshot,
    host.path,
    nextSnapshot,
  );
  return removed;
};

/**
 * Read the host's composed source tree as slots.
 * @param host - Live array occurrence before its plan is applied
 * @param context - Settlement holding retained sources beneath the host
 * @returns Source slots, or none when the tree is not an array
 */
const readSourceSlots = <Self extends FieldNodeRecord<Self>>(
  host: Self,
  context: SettlementContext<Self>,
): readonly unknown[] => {
  const source = readSourceTree(host, context);
  return isArray(source) ? source : [];
};
