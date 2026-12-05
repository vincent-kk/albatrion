import type { DerivedEquation } from '../../types/equation';
import type { EquationFact } from '../../types/equationFact';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { LayoutLoops } from '../../types/layoutLoops';
import type { LoopCharge } from '../../types/loopCharge';
import type { LayoutProjectionState, ProjectionState } from '../../types/projectionState';
import { projectField } from '../projection/projectField';
import { repairProjection } from '../projection/repairProjection';
import { renewProjectionVersion } from '../projection/renewProjectionVersion';
import { HeldSupplyPrefix } from '../projection/recipes/HeldSupplyPrefix';
import { markHeldScalar } from '../projection/recipes/markHeldScalar';
import { ensureProjectionRecipes } from '../projection/recipes/ensureProjectionRecipes';
import { CheckpointRows } from '../projection/candidate/CheckpointRows';
import { settleComponent } from './settleComponent';
import { captureEquationGraph } from './settleLayout/relations/captureEquationGraph';
import { orderedLayoutComponents } from './settleLayout/orderedLayoutComponents';
import { certifyRegisterCells } from './settleLayout/registers/certifyRegisterCells';
import { invalidateChangedCertificates } from './settleLayout/registers/invalidateChangedCertificates';
import { readCheckpointComponent } from './settleLayout/registers/readCheckpointComponent';
import { openRegisterPrefix } from './settleLayout/registers/openRegisterPrefix';
import { readComponentTopology } from './settleLayout/registers/readComponentTopology';
import { replayHeldComponent } from './settleLayout/registers/replayHeldComponent';
import { recordHeldLoop } from './settleLayout/registers/recordHeldLoop';
import { seedChangedReaders } from './settleLayout/registers/seedChangedReaders';
import { resolveLayoutGraph } from './settleLayout/resolveLayoutGraph';
import { settleLoop } from './settleLayout/settleLoop';

/** Additional prefix authority held by the caller across discovery boundaries. */
interface LayoutRegisterState {
  /** The predecessor supplied a completed layout rather than a diagnostic. */
  readonly allowsHeld: boolean;
  /** Components whose preceding layout ran entirely from held registers. */
  readonly previouslyHeld: ReadonlySet<number>;
  /** Entirely held sweeps available at the next discovery boundary. */
  readonly completedHeld: Set<number>;
  /** Whether context-dependent readers are reached from a changed context. */
  readonly isContextChanged: boolean;
  /** Receive the layout's final gate prefix for internal observation. */
  readonly observeDecisions?: (decisions: ReadonlyMap<string, boolean | undefined>) => void;
}

/**
 * Run one fixed layout, solving each component after its predecessors.
 * @param entry - Undecided prefix and current projection capacity
 * @param budget - Invocation-local changed-evaluation charges
 * @param reverseIndependent - Reverse traversal only between independent components
 * @param loops - Registers supplied by this Solve's preceding layout and produced by this layout
 * @param checkpoint - Occurrence directory reserved for the undecided candidate projection
 * @param registers - Authority and binding hooks for the checkpoint row prefix
 * @returns Complete readings or diagnostic sweeps of the exhausted components
 */
export const settleLayout = (
  entry: ProjectionState,
  budget: Map<string, LoopCharge>,
  reverseIndependent: boolean,
  loops?: LayoutLoops,
  checkpoint = new CheckpointRows(entry.layoutRelation?.candidate?.pages),
  registers?: LayoutRegisterState,
): LayoutEquationResult => {
  const prefix = openRegisterPrefix(checkpoint);
  const heldSupply = new HeldSupplyPrefix();
  const state: LayoutProjectionState = {
    ...entry, decisions: prefix.decisions, computed: prefix.computed, heldSupply,
  };
  const owner = state.layoutRelation ?? {};
  const candidate = owner.candidate;
  if (candidate) ensureProjectionRecipes(state.computed, (field) => candidate.recipes.get(field));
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
  prefix.bind(graph);
  const { occurrences, trimmed, edges } = graph;
  const components = orderedLayoutComponents(graph, reverseIndependent);
  const facts = new Map<number, EquationFact>();
  const blocked = new Set<number>();
  const exhausted = new Set<number>();
  const invalidated = before && before !== graph
    ? invalidateChangedCertificates(before, graph, checkpoint) : undefined;
  const sourceSeeds = before === graph
    ? seedChangedReaders(state.input, graph, registers?.isContextChanged) : undefined;
  const reached = new Set<number>();
  const heldTargets = new Set<string>();
  let hasDeferredSupply = false;
  let mustReadBeforeComparison = false;
  /** Resolve pending supplies only at an observation of the working projection. */
  const readRoot = () => {
    if (heldTargets.size > 0) {
      root = repairProjection(state, root, { targets: heldTargets });
      heldTargets.clear();
    } else if (hasDeferredSupply) {
      root = renewProjectionVersion(state, root) ??
        (heldSupply.hasSupply(root, heldSupply.revision)
          ? markHeldScalar(root, ensureProjectionRecipes(state.computed))
          : projectField(state, state.input.blueprint.root, []));
    }
    hasDeferredSupply = false;
    mustReadBeforeComparison = false;
    return root;
  };
  for (const component of components) {
    const key = graph.readerIds[component[0]];
    if (
      component.some((member) =>
        edges[member].some((writer) => blocked.has(writer)),
      )
    ) {
      for (const ordinal of component) {
        blocked.add(ordinal);
        const member = occurrences.read(ordinal);
        if (member.kind === 'derived') checkpoint.writeFormula(member.rule.source.slot, undefined);
        else checkpoint.writeDecision(graph.readerRows[ordinal], member.rule.key, undefined);
      }
      continue;
    }
    const members = component.map((ordinal) => occurrences.read(ordinal));
    const isLoop =
      component.length > 1 || edges[component[0]].includes(component[0]);
    const topology = isLoop ? readComponentTopology(graph, component) : [];
    const derivedMembers = members.every((member): member is DerivedEquation =>
      member.kind === 'derived',
    ) ? members : undefined;
    const held = derivedMembers && registers?.allowsHeld &&
      readCheckpointComponent(checkpoint, graph, component, invalidated);
    const unchangedReads = !!held && held[0].proof > 0 && sourceSeeds !== undefined &&
      !component.some((ordinal) => reached.has(ordinal) || sourceSeeds.has(graph.readerIds[ordinal]));
    const substituted = held && derivedMembers &&
      replayHeldComponent(
        state,
        derivedMembers,
        held,
        mustReadBeforeComparison && !unchangedReads ? readRoot() : root,
        isLoop ? budget : undefined,
        registers?.previouslyHeld.has(key) ?? false,
        unchangedReads,
      );
    if (substituted) {
      if (isLoop) {
        registers?.completedHeld.add(key);
        if (loops) recordHeldLoop(loops, state, members, topology, root, layout, trimmed,
          component.map((ordinal) => graph.readerRows[ordinal]));
      }
      for (const { rule } of derivedMembers) {
        if (substituted.defersSupply) {
          heldSupply.install(rule.pointer, rule.source.slot, rule.expression.schemaPath);
          hasDeferredSupply = true;
        } else heldTargets.add(rule.pointer);
      }
      if (!substituted.batchable) mustReadBeforeComparison = true;
      continue;
    }
    readRoot();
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
            checkpoint,
            component.map((ordinal) => graph.readerRows[ordinal]),
          )
        : settleComponent(state, root, members, isLoop ? budget : undefined);
    root = result.root;
    for (const [index, member] of members.entries()) {
      if (member.kind === 'gate') {
        if (!state.decisions.has(member.rule.key))
          checkpoint.writeDecision(graph.readerRows[component[index]], member.rule.key, undefined);
      } else if (!state.computed.has(member.rule.source.slot)) {
        const cell = checkpoint.readFormula(member.rule.source.slot);
        if (cell && Math.abs(cell.proof) === graph.readerIds[component[index]] + 1)
          checkpoint.writeFormula(member.rule.source.slot, undefined);
      }
    }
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
    } else if (derivedMembers) {
      certifyRegisterCells(state, derivedMembers, component.map((ordinal) => graph.readerIds[ordinal]), root);
    }
  }
  const exhaustedEquations = [...exhausted]
    .sort((left, right) => left - right)
    .map((ordinal) => occurrences.read(ordinal));
  if (exhaustedEquations.length > 0) {
    const exhaustedGateTargets = new Set(
      exhaustedEquations.flatMap((equation) =>
        equation.kind === 'gate' ? [...equation.targets] : [],
      ),
    );
    if (exhaustedGateTargets.size > 0) {
      root = projectField(
        { ...state, exhaustedGateTargets },
        state.input.blueprint.root,
        [],
      );
      heldTargets.clear();
      hasDeferredSupply = false;
    }
  }
  const defaultGraph = captureEquationGraph(occurrences, edges, trimmed);
  registers?.observeDecisions?.(state.decisions);
  return {
    get root() { return readRoot(); },
    computed: state.computed.size ? state.computed : entry.computed,
    get equations() { return defaultGraph.equations; },
    edges,
    trimmed,
    defaultGraph,
    outcomes: [...facts].sort(([left], [right]) => left - right).map(([, fact]) => fact),
    exhausted: exhaustedEquations,
  };
};
