import type { Optional } from '@aileron/declare';

import { getFeatureNodeIndex } from '../../../../../../structures/blueprint';
import {
  FieldNodeEventType,
  clearFieldNodeChanges,
  isTreeRecord,
  markFieldNodeEvent,
} from '../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { releaseDepartedRecords } from '../events/releaseDepartedRecords';
import type { DeliveryInputScreen } from '../../types/deliveryInputScreen';
import { collectGlobalStateDeltas } from './collectGlobalStateDeltas';
import { collectPublicationCandidates } from './queuePublishedChanges/collectPublicationCandidates';
import { queueNodeChanges } from './queuePublishedChanges/queueNodeChanges';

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
    const candidates = collectPublicationCandidates(
      context,
      emittingInputs?.keys(),
    );
    if (
      runtime.deliveredDiagnostics &&
      runtime.deliveredDiagnostics !== runtime.diagnostics
    )
      markFieldNodeEvent(context.root, FieldNodeEventType.UpdateDiagnostics);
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
      if (!isTreeRecord<Self>(candidate, runtime)) continue;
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
      queueNodeChanges(
        node,
        context,
        watchNodes.has(node.blueprintNode.id),
        emittingInputs?.get(node),
      );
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
