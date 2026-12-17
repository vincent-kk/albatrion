import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Fn, Optional } from '@aileron/declare';

import { BIT_MASK_NONE } from '@/schema-form/constants/bitmask';
import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  FIELD_RECORD_RUNTIME,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import { getFeatureNodeIndex } from '../../../../../../structures/blueprint';
import {
  FieldNodeEventType,
  FieldNodeRevisionLedger,
  advanceFieldNodeRevision,
  canOmitFieldNodePayload,
  clearFieldNodeChanges,
  engineRefreshRevisions,
  markFieldNodeEvent,
  recordFieldNodeRefreshCause,
} from '../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { collectWatchAffectedPaths } from '../events/collectWatchAffectedPaths';
import { queueChildrenEvent } from '../events/queueChildrenEvent';
import { queueControlledPropertiesEvent } from '../events/queueControlledPropertiesEvent';
import { queuePathEvent } from '../events/queuePathEvent';
import { queueSchemaEvent } from '../events/queueSchemaEvent';
import { queueStateEvent } from '../events/queueStateEvent';
import { queueValueEvent } from '../events/queueValueEvent';
import { releaseDepartedRecords } from '../events/releaseDepartedRecords';
import { createWatchDeliveryIndex } from '../readings/createWatchDeliveryIndex';
import { getWatchDeliveryPaths } from '../readings/getWatchDeliveryPaths';
import { isSameDeliveryValue } from '../readings/isSameDeliveryValue';
import { readFieldNodeWatchValues } from '../readings/readFieldNodeWatchValues';
import { collectGlobalStateDeltas } from './collectGlobalStateDeltas';
import type { DeliveryInputScreen } from '../../types/deliveryInputScreen';
import { releaseHeldInputEmission } from './releaseHeldInputEmission';
import { shouldRequestInputRefresh } from './shouldRequestInputRefresh';

/**
 * Compare every candidate record of the outer edge between its first and last public reading,
 * queue one event per changed fact, and advance the per-bit revision ledgers.
 * Each fact is decided in its own file under `utils/events/`.
 * @param context - Final settlement observations and write origin
 * @param emittingInputs - Screen comparison for surviving fields with current or held input emissions
 * @returns Nothing; records hold committed baselines and pending deliveries
 */
export const queuePublishedChanges = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  emittingInputs: ReadonlyMap<Self, DeliveryInputScreen<Self>> | undefined,
): void => {
  const runtime = context.root.runtime;
  runtime.deliveries ??= new Set();
  const previousTransitions = runtime.revisionTransitions;
  try {
    const watchIndex = runtime.deliveryWatchIndex;
    const watchNodes = getFeatureNodeIndex(runtime.blueprint).watchNodes;
    const affectedPaths = collectWatchAffectedPaths(context);
    const candidates = new Set<unknown>();
    for (const node of emittingInputs?.keys() ?? []) candidates.add(node);
    candidates.add(context.root);
    for (const change of context.pathChanges) candidates.add(change.node);
    if (watchIndex) {
      if (runtime.deliveredContext !== runtime.context)
        for (const watcher of watchIndex.contextNodes) candidates.add(watcher);
      if (affectedPaths)
        for (const path of affectedPaths)
          watchIndex.collectAffected(path, candidates);
    }
    const isTreeNode = (value: unknown): value is Self =>
      value !== null &&
      typeof value === 'object' &&
      Reflect.get(value, FIELD_RECORD_RUNTIME) === runtime;
    let silentMask = BIT_MASK_NONE;
    const markSilent = (_node: Self, bit: FieldNodeEventType): void => {
      silentMask |= bit;
    };
    let mark: Fn<
      [
        node: Self,
        bit: FieldNodeEventType,
        payload?: unknown,
        options?: unknown,
      ]
    > = markFieldNodeEvent;
    for (const node of runtime.revisionNodes ?? []) candidates.add(node);
    if (
      runtime.deliveredDiagnostics &&
      runtime.deliveredDiagnostics !== runtime.diagnostics
    )
      mark(context.root, FieldNodeEventType.UpdateDiagnostics);
    runtime.deliveredDiagnostics = runtime.diagnostics;
    const globalState = collectGlobalStateDeltas(context);
    const { departing: globalDeparting, loadNodes } = globalState;
    const { enteredNodes, changedNodes } = context;
    const sources: readonly Optional<ReadonlySet<unknown>>[] = [
      globalDeparting,
      enteredNodes,
      changedNodes,
      loadNodes,
      candidates,
    ];
    let sourceIndex = 0;
    let iterator: Iterator<unknown> = globalDeparting.values();
    while (true) {
      const next = iterator.next();
      if (next.done) {
        do sourceIndex++;
        while (sourceIndex < sources.length && !sources[sourceIndex]?.size);
        if (sourceIndex === sources.length) break;
        iterator = sources[sourceIndex]!.values();
        continue;
      }
      const candidate = next.value;
      if (!isTreeNode(candidate)) continue;
      const node = candidate;
      if (
        (sourceIndex > 0 &&
          globalDeparting.size &&
          globalDeparting.has(node)) ||
        (sourceIndex > 1 && enteredNodes.size && enteredNodes.has(node)) ||
        (sourceIndex > 2 && changedNodes.size && changedNodes.has(node)) ||
        (sourceIndex > 3 && loadNodes?.size && loadNodes.has(node))
      )
        continue;
      if (sourceIndex < 4) globalState.visit(node);
      if (
        sourceIndex === 0 &&
        !candidates.has(node) &&
        !(enteredNodes.size && enteredNodes.has(node)) &&
        !(changedNodes.size && changedNodes.has(node)) &&
        !loadNodes.has(node)
      ) {
        clearFieldNodeChanges(node);
        continue;
      }
      if (node.isDetached) {
        clearFieldNodeChanges(node);
        node.__deliveryWatchValues__ = undefined;
        watchIndex?.remove(node);
        continue;
      }
      const initialized = node.__isDeliveryInitialized__;
      const previousWatchValues = node.__deliveryWatchValues__ ?? EMPTY_ARRAY;
      const hasWatch = watchNodes.has(node.blueprintNode.id);
      const watched = hasWatch ? readFieldNodeWatchValues(node) : EMPTY_ARRAY;
      if (hasWatch) {
        if (watched.length) {
          const index = (runtime.deliveryWatchIndex ??=
            createWatchDeliveryIndex<Self>(runtime));
          index.update(node, getWatchDeliveryPaths(node));
        } else runtime.deliveryWatchIndex?.remove(node);
      }
      let watchChanged =
        initialized && watched.length !== previousWatchValues.length;
      for (
        let index = 0;
        initialized && !watchChanged && index < watched.length;
        index++
      )
        if (!isSameDeliveryValue(watched[index], previousWatchValues[index]))
          watchChanged = true;
      const silent = canOmitFieldNodePayload(node);
      mark = silent ? markSilent : markFieldNodeEvent;
      silentMask = BIT_MASK_NONE;
      const screen = emittingInputs?.get(node);
      const refreshInput = shouldRequestInputRefresh(node, context, screen);
      const hasChangedStrategy =
        initialized && context.previousStrategies?.has(node);
      queueValueEvent(node, context, mark, silent);
      if (initialized) {
        queuePathEvent(node, mark, silent);
        if (hasChangedStrategy) mark(node, FieldNodeEventType.UpdateChildren);
        else queueChildrenEvent(node, mark);
        queueStateEvent(node, mark);
        queueControlledPropertiesEvent(node, mark, watchChanged);
        queueSchemaEvent(node, mark, silent);
      }
      if (refreshInput) {
        if (screen?.unheld)
          for (const emission of screen.unheld)
            releaseHeldInputEmission(runtime.heldInputEmissions, emission);
        if (node.behavior.strategy === NODE_STRATEGY_BRANCH)
          engineRefreshRevisions.set(
            node,
            (engineRefreshRevisions.get(node) ?? 0) + 1,
          );
        const refresh = FieldNodeEventType.RequestRefresh;
        const hasPreviousRequest = !!(
          (node.__pendingDelivery__?.type ?? 0) & refresh
        );
        mark(node, refresh);
        const event = node.__pendingDelivery__;
        if (event) {
          const isOther =
            context.resetNodes?.has(node) ||
            !!((node.__pendingNonSettleDelivery__?.type ?? 0) & refresh);
          recordFieldNodeRefreshCause(
            event,
            isOther ? null : (screen?.cause ?? null),
            hasPreviousRequest,
            (node.__revisionLedger__[refresh] ?? 0) + 1,
          );
        }
      }
      node.__isDeliveryInitialized__ = true;
      if (hasWatch) node.__deliveryWatchValues__ = watched;
      clearFieldNodeChanges(node);
      if (silentMask) node.__pendingRevisionMask__ |= silentMask;
      if (node.__pendingRevisionMask__) {
        if (silent)
          advanceFieldNodeRevision(node, node.__pendingRevisionMask__, silent);
        else
          node.__revisionLedger__ = new FieldNodeRevisionLedger(
            node.__revisionLedger__,
            node.__pendingRevisionMask__,
          );
        node.__pendingRevisionMask__ = BIT_MASK_NONE;
      }
    }
    globalState.finish();
    if (runtime.heldInputEmissions?.size === 0)
      runtime.heldInputEmissions = undefined;
    runtime.revisionNodes?.clear();
    releaseDepartedRecords(context);
    runtime.deliveredContext = runtime.context;
    runtime.deliveryAffectedPaths = undefined;
  } finally {
    if (runtime.revisionTransitions !== previousTransitions)
      runtime.revisionTransitions = previousTransitions;
  }
};
