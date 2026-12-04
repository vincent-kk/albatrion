import type { DerivedEquation } from '../../types/equation';
import type { EquationFact } from '../../types/equationFact';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { LayoutLoops } from '../../types/layoutLoops';
import type { LoopCharge } from '../../types/loopCharge';
import type { LayoutProjectionState } from '../../types/projectionState';
import { projectField } from '../projection/projectField';
import { repairProjection } from '../projection/repairProjection';
import { CheckpointRows } from '../projection/candidate/CheckpointRows';
import { settleComponent } from './settleComponent';
import { captureEquationGraph } from './settleLayout/relations/captureEquationGraph';
import { orderedLayoutComponents } from './settleLayout/orderedLayoutComponents';
import type { HeldComponent } from './settleLayout/registers/heldComponent';
import { readComponentTopology } from './settleLayout/registers/readComponentTopology';
import { replayHeldComponent } from './settleLayout/registers/replayHeldComponent';
import { recordHeldLoop } from './settleLayout/registers/recordHeldLoop';
import { retireDepartedCertificates } from './settleLayout/registers/retireDepartedCertificates';
import { saveHeldComponent } from './settleLayout/registers/saveHeldComponent';
import { seedChangedReaders } from './settleLayout/registers/seedChangedReaders';
import { resolveLayoutGraph } from './settleLayout/resolveLayoutGraph';
import { settleLoop } from './settleLayout/settleLoop';

/**
 * Run one fixed layout, solving each component after its predecessors.
 * @param state - Fresh registers and the current projection capacity
 * @param budget - Invocation-local changed-evaluation charges
 * @param reverseIndependent - Reverse traversal only between independent components
 * @param loops - Registers supplied by this Solve's preceding layout and produced by this layout
 * @param checkpoint - Occurrence directory reserved for the undecided candidate projection
 * @returns Complete readings or diagnostic sweeps of the exhausted components
 */
export const settleLayout = (
  state: LayoutProjectionState,
  budget: Map<string, LoopCharge>,
  reverseIndependent: boolean,
  loops?: LayoutLoops,
  checkpoint = new CheckpointRows(state.layoutRelation?.candidate?.pages),
): LayoutEquationResult => {
  const owner = state.layoutRelation ?? {};
  const candidate = owner.candidate;
  candidate?.openLayout();
  const layout = projectField(
    {
      ...state,
      isCollectingEquations: true,
      candidate,
      candidateReach: candidate?.reach,
      checkpoint,
      checkpointPrefix: {},
    },
    state.input.blueprint.root,
    [],
  );
  let root = layout;
  const before = owner.current;
  const graph = resolveLayoutGraph({ ...state, checkpoint }, layout, owner, candidate?.hasGeometryEdit);
  const { occurrences, trimmed, edges } = graph;
  const components = orderedLayoutComponents(graph, reverseIndependent);
  const facts = new Map<number, EquationFact>();
  const blocked = new Set<number>();
  const exhausted = new Set<number>();
  const schedule = state.layoutSchedule;
  if (before && before !== graph && schedule)
    retireDepartedCertificates(before, graph, schedule.completed);
  const sourceSeeds = before === graph ? seedChangedReaders(state.input, graph) : undefined;
  const reached = new Set<number>();
  const heldTargets = new Set<string>();
  /** Stage only certificate edits needed by the next layout. */
  const stageCertificate = (key: number, certificate: HeldComponent | undefined) => {
    const journal = schedule?.completed;
    if (journal && journal.get(key) !== certificate) journal.set(key, certificate);
  };
  /** Apply the pending scalar registers before an evaluator can read their projection. */
  const projectHeld = () => {
    if (heldTargets.size === 0) return;
    root = repairProjection(state, root, { targets: heldTargets });
    heldTargets.clear();
  };
  for (const component of components) {
    const key = graph.readerIds[component[0]];
    if (
      component.some((member) =>
        edges[member].some((writer) => blocked.has(writer)),
      )
    ) {
      for (const member of component) blocked.add(member);
      stageCertificate(key, undefined);
      continue;
    }
    const members = component.map((ordinal) => occurrences.read(ordinal));
    const isLoop =
      component.length > 1 || edges[component[0]].includes(component[0]);
    const topology = isLoop ? readComponentTopology(graph, component) : [];
    const derivedMembers = members.every((member): member is DerivedEquation =>
      member.kind === 'derived',
    ) ? members : undefined;
    const held = derivedMembers && schedule?.completed.get(key);
    const substituted = held && derivedMembers &&
      replayHeldComponent(
        state,
        derivedMembers,
        held,
        root,
        isLoop ? budget : undefined,
        schedule?.previouslyHeld.has(key) ?? false,
        held.hasStableScalars && sourceSeeds !== undefined &&
          !component.some((ordinal) => reached.has(ordinal) || sourceSeeds.has(graph.readerIds[ordinal])),
      );
    if (substituted) {
      stageCertificate(key, held);
      if (isLoop) {
        schedule?.completedHeld.add(key);
        if (loops) recordHeldLoop(loops, state, members, topology, root, layout, trimmed);
      }
      for (const [ordinal, member] of derivedMembers.entries()) {
        heldTargets.add(member.rule.pointer);
        checkpoint.useRegister(member.rule.source.slot, 'cells' in held ? held.cells[ordinal] : held);
      }
      if (!substituted.batchable) projectHeld();
      continue;
    }
    projectHeld();
    const result =
      isLoop && loops
        ? settleLoop(
            state,
            root,
            members,
            topology,
            layout,
            trimmed,
            loops,
            budget,
          )
        : settleComponent(state, root, members, isLoop ? budget : undefined);
    root = result.root;
    for (const ordinal of component)
      for (const reader of graph.readers[ordinal]) reached.add(reader);
    for (const ordinal of component) {
      const fact = result.facts.get(occurrences.rule(ordinal).key);
      if (fact) facts.set(ordinal, fact);
    }
    if (result.exhausted) {
      for (const member of component) {
        blocked.add(member);
        exhausted.add(member);
      }
      stageCertificate(key, undefined);
    } else if (schedule) {
      const certificate = derivedMembers && saveHeldComponent(derivedMembers, state.computed, root);
      stageCertificate(key, certificate);
      if (derivedMembers)
        for (const [ordinal, member] of derivedMembers.entries())
          checkpoint.useRegister(member.rule.source.slot,
            certificate && ('cells' in certificate ? certificate.cells[ordinal] : certificate));
    }
  }
  projectHeld();
  const exhaustedEquations = [...exhausted]
    .sort((left, right) => left - right)
    .map((ordinal) => occurrences.read(ordinal));
  if (exhaustedEquations.length > 0) {
    const exhaustedGateTargets = new Set(
      exhaustedEquations.flatMap((equation) =>
        equation.kind === 'gate' ? [...equation.targets] : [],
      ),
    );
    if (exhaustedGateTargets.size > 0)
      root = projectField(
        { ...state, exhaustedGateTargets },
        state.input.blueprint.root,
        [],
      );
  }
  const defaultGraph = captureEquationGraph(occurrences, edges, trimmed);
  return {
    root,
    computed: state.computed,
    get equations() { return defaultGraph.equations; },
    edges,
    trimmed,
    defaultGraph,
    outcomes: [...facts].sort(([left], [right]) => left - right).map(([, fact]) => fact),
    exhausted: exhaustedEquations,
  };
};
