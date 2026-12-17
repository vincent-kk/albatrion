import { collectFieldNodes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/collectFieldNodes';

import type { FieldNode } from '@/schema-form/core/surface';

import { createEngine } from '../../../../../../__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '../../../../../../__tests__/differential-probe/engine/runBoundary';
import type { ProbeForm } from '../../../../../../__tests__/differential-probe/types';
import { readEngineStrategy } from '../../../../../../__tests__/step-reference/engine-readings/fixtures/strategy/readEngineStrategy';
import { projectionObservation } from '../generalProjection/projectionObservation';
import { gateCallOracle } from './gateCallOracle';
import { scheduleObservation } from './scheduleObservation';

/**
 * Observe an isolated engine history through the selected scheduling implementation.
 * @param form - Schema, initial state and ordered public operations
 * @param mode - Scheduler and marking strategy for this isolated mount
 * @param reverse - Traverse independent occurrences in reverse authored order
 * @param withValidator - Whether this mount provides an if predicate
 * @returns Per-layout and per-member observations in their original order
 */
export function replaySchedule(
  form: ProbeForm,
  mode: typeof scheduleObservation.mode,
  reverse = false,
  withValidator = true,
) {
  gateCallOracle.results = mode === 'oracle' ? new Map() : undefined;
  Object.assign(scheduleObservation, {
    mode,
    reverse,
    solves: 0,
    layouts: [],
    components: [],
    solutions: [],
    expansions: [],
    demands: [],
    checkpoints: [],
    attempts: [],
    calls: [],
    memberEffects: [],
    loopRuns: 0,
    bindingSizes: [],
    certificateSizes: [],
    retainedRetiredSlots: [],
  });
  Object.assign(scheduleObservation.work, {
    restarted: 0,
    sourceBindingsSubstituted: 0,
    relationsSubstituted: 0,
    substituted: 0,
    omitted: 0,
    entries: 0,
    projectedNodes: 0,
    maxProjectedNodes: 0,
    isMeasuringLoop: false,
  });
  Object.assign(projectionObservation, {
    solves: 0,
    readings: [],
    identities: new Map(),
  });
  const engine = createEngine(form, withValidator);
  const { root } = engine;
  const boundaries = [];
  let prior = new Map<FieldNode, string>();
  let epochs = new Map<FieldNode, number>();
  engine.watch(root);
  form.bindEngine?.(root);
  try {
    for (const operation of [
      { kind: 'load', value: form.data } as const,
      ...(form.operations ?? []),
    ]) {
      const observation = runBoundary(
        engine,
        operation,
        boundaries.length === 0,
        root.outputValue,
      );
      const nodes = collectFieldNodes(root);
      const current = readEngineStrategy(root, prior, epochs, []);
      prior = current.identities;
      epochs = current.interactionEpochs;
      boundaries.push({
        observation,
        output: root.outputValue,
        outputKeys: Object.keys(root.outputValue ?? {}),
        changes: [...engine.changes],
        deliveries: engine.deliveries.map(({ node, ...event }) => event),
        readings: [...current.observations],
        presentation: nodes.map((node) => [
          node.path,
          node.defaultValue,
          node.isDivergent,
          node.isActive,
          node.state,
          node.inactiveValues,
          epochs.get(node),
        ]),
      });
      for (const node of nodes) engine.watch(node);
      if (boundaries.length === 1)
        for (const { path, resolve } of form.inactiveResolvers ?? [])
          root.find(path)?.onInactive(resolve);
    }
    requireScheduleObservation();
    const {
      mode: _mode,
      reverse: _reverse,
      loopRuns: _loopRuns,
      bindingSizes: _bindingSizes,
      certificateSizes: _certificateSizes,
      retainedRetiredSlots: _retainedRetiredSlots,
      work: _work,
      ...trace
    } = scheduleObservation;
    return { ...trace, projection: projectionObservation.readings, boundaries };
  } finally {
    form.bindEngine?.(undefined);
    scheduleObservation.mode = 'retained';
    scheduleObservation.reverse = false;
    gateCallOracle.results = undefined;
    gateCallOracle.present = undefined;
    gateCallOracle.births = undefined;
  }
}

/** The historical scheduler-arm metrics have no native counterpart. */
function requireScheduleObservation(): void {
  throw new Error('Settlement observation unavailable: v1 alternate schedulers and certificates');
}
