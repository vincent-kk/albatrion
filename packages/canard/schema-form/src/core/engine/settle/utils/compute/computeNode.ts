import type { Optional } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../record';
import { FieldNodeWriteKind } from '../../../types/value';
import { engineModes } from '../../../utils/cache/engineModes';
import type { GateWheelFrame } from '../../types/gateWheel';
import type { SettlementContext } from '../../types/settlement';
import { flushPresenceTemplates } from '../dependencies/flushPresenceTemplates';
import { registerPresenceChanges } from '../dependencies/registerPresenceChanges';
import { canSkipGateWheel } from '../gates/canSkipGateWheel';
import { finishGateTableRound } from '../gates/finishGateTableRound';
import { gateWheelEvaluation } from '../gates/gateWheelEvaluation';
import { getHostWheelBudgetCap } from '../gates/getGateBudgetCap';
import { prepareGateTableRound } from '../gates/prepareGateTableRound';
import { verifyGateWheelConfirmation } from '../gates/verifyGateWheelConfirmation';
import { updateOutput } from '../output/updateOutput';
import { recomposeOwnSchema } from './childSelection/recomposeOwnSchema';
import { selectChildren } from './childSelection/selectChildren';
import { discardStaticHostPreparation } from './childSelection/utils/discardStaticHostPreparation';
import { dirtyChildren } from './dirtyChildren';
import { markStaleRoundDecisions } from './markStaleRoundDecisions';
import { preserveReferences } from './preserveReferences';
import { primeHost } from './primeHost';
import { recordWheelStartSchemas } from './recordWheelStartSchemas';
import { relocatedGates } from './relocatedGates';
import { scheduleChangedRelocatedGates } from './scheduleChangedRelocatedGates';
import { scheduleRelocatedGates } from './scheduleRelocatedGates';
import { selectNodeSchema } from './selectNodeSchema';
import { computeStableNode } from './utils/computeStableNode';
import { hasIndependentLeafDefaults } from './utils/hasIndependentLeafDefaults';
import { prepareHostWheelPlan } from './utils/prepareHostWheelPlan';

/** Annotates the lazily created `presenceComputeStarts`; an argument-less `new Map()` would be `Map<any, any>`. */
type PresenceComputeStarts<Self> = Map<Self, number>;
/** Annotates the lazily created `presenceRoundStarts`; an argument-less `new Map()` would be `Map<any, any>`. */
type PresenceRoundStarts<Self> = Map<Self, number>;

/**
 * Finish a dirty subtree with one descent and a bounded host gate wheel.
 * This helper stays here because it recurses through the exported wrapper; a separate file would create an import cycle.
 * @param node - Current live node reached from the root
 * @param context - Dirty paths and current commit's deferred failure
 * @returns Nothing; the record carries its calculated values
 */
const computeNodeBody = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  context: SettlementContext<Self>,
): void => {
  if (
    !context.hasGates &&
    context.root.runtime.blueprint.capabilities.isBranchless &&
    context.shapeDirtyPaths.size === 0 &&
    context.enteredNodes.size === 0
  ) {
    computeStableNode(node, context);
    return;
  }
  if (!context.dirtyPaths.has(node.path)) return;
  if (context.hasGates) {
    context.presenceClock = (context.presenceClock ?? 0) + 1;
    const starts: PresenceComputeStarts<Self> =
      (context.presenceComputeStarts ??= new Map());
    starts.set(node, context.presenceClock);
  }
  if (engineModes.gateWheel === 'record') {
    const metrics = (context.presenceMetrics ??= {
      computes: new Map(),
      ancestorRechecks: 0,
      ancestorWheels: 0,
      calls: 0,
      ownerInsertions: 0,
      indexLookups: 0,
    });
    metrics.computes.set(node.path, (metrics.computes.get(node.path) ?? 0) + 1);
    context.redecideMetrics ??= { checks: 0, rounds: 0 };
  }
  if (
    node === context.root &&
    context.kind === FieldNodeWriteKind.Load &&
    node.behavior.type === 'object' &&
    node.behavior.strategy === 'branch' &&
    !node.__isDeliveryInitialized__ &&
    !context.isAutomaticWriteSuppressed &&
    !context.hasGates &&
    context.writtenInputs.get(node) === undefined &&
    hasIndependentLeafDefaults(node.runtime.blueprint)
  )
    context.initialOutputs = [];
  context.stateDirtyNodes.add(node);
  if (
    !context.hasGates &&
    node.__parent__ !== null &&
    node.behavior.strategy === 'terminal' &&
    context.enteredNodes.has(node)
  ) {
    if (context.initialOutputs) context.initialOutputs.push(node);
    else updateOutput(node, context);
    context.dirtyPaths.delete(node.path);
    return;
  }
  if (!context.hasGates && !context.shapeDirtyPaths.has(node.path)) {
    if (node.behavior.strategy === 'branch') {
      const recalculated = dirtyChildren(node, context);
      for (let index = 0; index < recalculated.length; index++)
        computeNode(recalculated[index], context);
      updateOutput(node, context, recalculated);
    } else {
      if (node.__parent__ === null) selectNodeSchema(node, context);
      updateOutput(node, context);
    }
    context.dirtyPaths.delete(node.path);
    return;
  }
  if (!context.originalSchemas.has(node.path))
    context.originalSchemas.set(node.path, node.__schema__);
  if (node.behavior.strategy !== 'branch') {
    if (node.__parent__ === null) selectNodeSchema(node, context);
    updateOutput(node, context);
    context.dirtyPaths.delete(node.path);
    return;
  }
  const previousValue = node.__value__;
  const previousOutputValue = node.__outputValue__;
  const previousChildren = node.children;
  const previousSchema = node.__schema__;
  const wasActive = node.isActive;
  const computeStart = context.decisionLog?.length ?? 0;
  if (!context.shapeDirtyPaths.has(node.path)) {
    const recalculated = dirtyChildren(node, context);
    let registrations = context.presenceRegistrations ?? 0;
    for (let index = 0; index < recalculated.length; index++)
      computeNode(recalculated[index], context);
    let wheel = context.shapeDirtyPaths.has(node.path);
    let computed: Optional<Set<Self>>;
    while (!wheel && (context.presenceRegistrations ?? 0) !== registrations) {
      if (context.presenceMetrics) context.presenceMetrics.ancestorRechecks++;
      registrations = context.presenceRegistrations ?? 0;
      computed ??= new Set(recalculated);
      const pending: Self[] = [];
      const candidates = dirtyChildren(node, context);
      for (let index = 0; index < candidates.length; index++) {
        const child = candidates[index];
        if (!context.dirtyPaths.has(child.path)) continue;
        if (computed.has(child)) {
          wheel = true;
          break;
        }
        pending.push(child);
      }
      if (wheel) break;
      for (let index = 0; index < pending.length; index++) {
        computed.add(pending[index]);
        recalculated.push(pending[index]);
        computeNode(pending[index], context);
      }
      wheel = context.shapeDirtyPaths.has(node.path);
    }
    if (!wheel) {
      updateOutput(node, context, recalculated);
      context.dirtyPaths.delete(node.path);
      return;
    }
    if (context.presenceMetrics) context.presenceMetrics.ancestorWheels++;
  }
  const previous = {
    value: previousValue,
    outputValue: previousOutputValue,
    children: previousChildren,
    schema: previousSchema,
    isActive: wasActive,
  };
  const prior = node.__childrenByName__ ?? {};
  let wheelPlan = context.hasGates ? prepareHostWheelPlan(node) : undefined;
  let gates = wheelPlan?.gates ?? [];
  const relocatedOccurrences = wheelPlan?.relocatedOccurrences ?? [];
  const resetChildren =
    gates.length > 0
      ? primeHost(node, prior, context, relocatedOccurrences.length > 0)
      : undefined;
  const initialDirty = dirtyChildren(node, context);
  for (let index = 0; index < initialDirty.length; index++)
    computeNode(initialDirty[index], context);
  const deferBaseline =
    wheelPlan?.isBaselineEligible === true &&
    context.kind !== FieldNodeWriteKind.Load &&
    !context.distributedInputs.has(node) &&
    context.pathChanges.length === 0;
  if (deferBaseline) (context.pendingOutputs ??= new Set()).add(node);
  else if (gates.length > 0 && updateOutput(node, context))
    scheduleRelocatedGates(relocatedGates(node), context);
  let cap = wheelPlan
    ? context.distributedInputs.size > 0 || wheelPlan.cap === undefined
      ? (wheelPlan.cap = getHostWheelBudgetCap(
          node,
          node.runtime.blueprint,
          gates,
        ))
      : wheelPlan.cap
    : 1;
  let confirmation: Optional<GateWheelFrame>;
  let previousPredicate: Optional<boolean>;
  let lastStructure = prior;
  let registered = false;
  let hasRelocated = relocatedOccurrences.length > 0;
  for (let round = 0; round < cap; round++) {
    const roundValue = node.__value__;
    const roundOutputValue = node.__outputValue__;
    const frame: Optional<GateWheelFrame> =
      gates.length > 0 && context.kind !== FieldNodeWriteKind.Load
        ? {
            inputs: new Map(),
            isConsistent: true,
            gateCount: gates.length,
            exceptionVersion: context.gateExceptionVersion,
            ...(engineModes.gateWheel === 'shadow' ? { evaluations: [] } : {}),
          }
        : undefined;
    context.gateWheelFrame = frame;
    const decisionStart =
      round === 0 ? computeStart : (context.decisionLog?.length ?? 0);
    prepareGateTableRound(node, context, round);
    const schemaChanged =
      node.__parent__ === null && selectNodeSchema(node, context);
    if (context.hasGates) {
      context.presenceClock = (context.presenceClock ?? 0) + 1;
      const starts: PresenceRoundStarts<Self> = (context.presenceRoundStarts ??=
        new Map());
      starts.set(node, context.presenceClock);
    }
    const publication = { isFlushed: false };
    const changed = selectChildren(
      node,
      context,
      prior,
      (child) => computeNode(child, context),
      gates.length > 0,
      hasRelocated,
      registered,
      publication,
    );
    if (round === 0 && resetChildren?.length)
      recordWheelStartSchemas(node, resetChildren, context);
    const flagged = context.presenceHosts?.delete(node) === true;
    if (flagged || registered)
      registered =
        registerPresenceChanges(node, lastStructure, context) || registered;
    if (registered) lastStructure = node.__childrenByName__ ?? {};
    flushPresenceTemplates(node, context);
    const dirty = dirtyChildren(node, context);
    for (let index = 0; index < dirty.length; index++)
      computeNode(dirty[index], context);
    let outputChanged = false;
    const unchangedPublication =
      deferBaseline &&
      !hasRelocated &&
      !schemaChanged &&
      !changed &&
      dirty.length === 0 &&
      !context.pendingOutputs?.has(node) &&
      node.__value__ === roundValue &&
      node.__outputValue__ === roundOutputValue &&
      !context.distributedInputs.has(node) &&
      context.pathChanges.length === 0;
    if (context.initialOutputs) context.initialOutputs.push(node);
    else if (
      !unchangedPublication &&
      (!deferBaseline ||
        hasRelocated ||
        !publication.isFlushed ||
        dirty.length > 0 ||
        context.pendingOutputs?.has(node))
    )
      outputChanged = updateOutput(node, context);
    if (wheelPlan) wheelPlan = prepareHostWheelPlan(node, wheelPlan);
    gates = wheelPlan?.gates ?? gates;
    const currentRelocatedOccurrences = wheelPlan?.relocatedOccurrences ?? [];
    hasRelocated = currentRelocatedOccurrences.length > 0;
    cap = wheelPlan
      ? context.distributedInputs.size > 0 || wheelPlan.cap === undefined
        ? (wheelPlan.cap = getHostWheelBudgetCap(
            node,
            node.runtime.blueprint,
            gates,
          ))
        : wheelPlan.cap
      : 1;
    if (outputChanged)
      scheduleRelocatedGates(currentRelocatedOccurrences, context);
    const publishedChanged =
      !outputChanged &&
      context.kind !== FieldNodeWriteKind.Load &&
      (node.__value__ !== roundValue ||
        node.__outputValue__ !== roundOutputValue) &&
      scheduleChangedRelocatedGates(currentRelocatedOccurrences, context);
    const redecided =
      gates.length > 0 && markStaleRoundDecisions(context, decisionStart);
    if (redecided && context.redecideMetrics) context.redecideMetrics.rounds++;
    if (node === context.root && context.decisionLog)
      context.decisionLog.length = decisionStart;
    const wheelChanged =
      schemaChanged || changed || outputChanged || publishedChanged;
    finishGateTableRound(node, context);
    if (frame && confirmation)
      verifyGateWheelConfirmation(confirmation, frame, wheelChanged);
    if (frame && previousPredicate === false && !wheelChanged)
      gateWheelEvaluation.missCount++;
    const skip =
      frame !== undefined &&
      wheelChanged &&
      canSkipGateWheel(node, context, frame, round, cap, gates.length) &&
      !redecided;
    if (skip) {
      gateWheelEvaluation.predictionCount++;
      if (engineModes.gateWheel === 'skip') {
        gateWheelEvaluation.skipCount++;
        preserveReferences(node, previous, context);
        context.dirtyPaths.delete(node.path);
        return;
      }
    }
    confirmation =
      skip && engineModes.gateWheel === 'shadow' ? frame : undefined;
    previousPredicate = skip;
    if (
      !schemaChanged &&
      !changed &&
      !outputChanged &&
      !publishedChanged &&
      !redecided
    ) {
      preserveReferences(node, previous, context);
      context.dirtyPaths.delete(node.path);
      return;
    }
  }
  if (gates.length > 0) context.hostWheelExceeded = cap;
  preserveReferences(node, previous, context);
  context.dirtyPaths.delete(node.path);
};

/**
 * Isolate recursive computation so a child host never contributes parent gate witnesses.
 * @param node - Dirty subtree reached by the existing compute traversal
 * @param context - Current settlement with its caller's optional gate frame
 * @returns Nothing; restores the caller frame even if computation throws
 */
export const computeNode = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  context: SettlementContext<Self>,
): void => {
  const parentFrame = context.gateWheelFrame;
  let computed = false;
  context.gateWheelFrame = undefined;
  try {
    computeNodeBody(node, context);
    // An item recomposes its own schema after publishing the values its decisions read.
    if (context.ownSchemaPaths?.delete(node.path)) {
      if (!recomposeOwnSchema(node, context)) {
        if (node.__parent__) context.shapeDirtyPaths.add(node.__parent__.path);
      } else if (context.dirtyPaths.has(node.path))
        computeNodeBody(node, context);
    }
    if (node === context.root) flushPresenceTemplates(undefined, context);
    computed = true;
  } finally {
    context.gateWheelFrame = parentFrame;
    if (node === context.root) {
      if (context.decisionLog) context.decisionLog.length = 0;
      if (!computed) discardStaticHostPreparation(context);
      context.restoreGateSelectionDirty?.();
      context.gateSelectionRounds?.clear();
    }
  }
};
