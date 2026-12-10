import type { DerivedEquation } from '../../types/equation';
import type { EquationFact, EquationOccurrence } from '../../types/equationFact';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { LayoutLoops } from '../../types/layoutLoops';
import type { LoopCharge } from '../../types/loopCharge';
import type { LayoutProjectionState, ProjectionState } from '../../types/projectionState';
import { findProjectedField } from '../projection/findProjectedField';
import { projectField } from '../projection/projectField';
import { repairProjection } from '../projection/repairProjection';
import { ensureProjectionRecipes } from '../projection/recipes/ensureProjectionRecipes';
import { CheckpointRows } from '../projection/candidate/rows/CheckpointRows';
import { readCheckpointBranch } from '../projection/candidate/children/readCheckpointBranch';
import { readCheckpointContainer } from '../projection/candidate/children/readCheckpointContainer';
import { settleComponent } from './settleComponent';
import { captureEquationGraph } from './settleLayout/relations/captureEquationGraph';
import type { ComponentRetryReason } from './settleLayout/relations/componentEntries';
import { installComponentRetries } from './settleLayout/relations/installComponentRetries';
import { readComponentRetries } from './settleLayout/relations/readComponentRetries';
import { ComponentQueue } from './settleLayout/ComponentQueue';
import type { ComponentReach } from './settleLayout/ComponentQueue';
import { certifyRegisterCells } from './settleLayout/registers/certifyRegisterCells';
import { invalidateChangedCertificates } from './settleLayout/registers/invalidateChangedCertificates';
import { hasRegisterChanged } from './settleLayout/registers/hasRegisterChanged';
import { inheritRegisterPrefix } from './settleLayout/registers/inheritRegisterPrefix';
import { openRegisterPrefix } from './settleLayout/registers/openRegisterPrefix';
import { readCheckpointComponent } from './settleLayout/registers/readCheckpointComponent';
import { readComponentTopology } from './settleLayout/registers/readComponentTopology';
import { replayHeldComponent } from './settleLayout/registers/replayHeldComponent';
import { recordHeldLoop } from './settleLayout/registers/recordHeldLoop';
import { seedChangedReaders } from './settleLayout/registers/seedChangedReaders';
import { resolveLayoutGraph } from './settleLayout/resolveLayoutGraph';
import { settleLoop } from './settleLayout/settleLoop';
import { readLoopFacts } from './settleLayout/settleLoop/readLoopFacts';
import { layoutDrafts } from '../view/layoutDrafts';
import { verifyTrace } from '../../../../utils/trace/verifyTrace';

/**
 * The root's formula-cell read that a container rebuilt from its row was produced with:
 * `readCheckpointContainer` projects the root as not supplied by a formula.
 */
const UNSUPPLIED_ROOT = [false] as const;

/** Additional prefix authority held by the caller across discovery boundaries. */
interface LayoutRegisterState {
  /** The predecessor supplied a completed layout rather than a diagnostic. */
  readonly allowsHeld: boolean;
  /** Whether the predecessor's formula proposals have been installed as sources. */
  readonly areHeld: boolean;
  /** Loop components whose preceding layout used a wholly held sweep. */
  readonly previouslyHeld: ReadonlySet<number>;
  /** Wholly held sweeps available to this Solve's next discovery layout. */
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
  const state: LayoutProjectionState = {
    ...entry, decisions: prefix.decisions, computed: prefix.computed,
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
  const before = owner.current;
  const graph = resolveLayoutGraph(
    { ...state, checkpoint }, layout, owner, candidate?.hasGeometryEdit, reverseIndependent,
  );
  prefix.bind(graph);
  const { occurrences, trimmed, edges } = graph;
  const queue = new ComponentQueue(graph.componentEntries, occurrences.size);
  const facts = new Map<number, EquationFact>();
  const withdrawn = new Map<number, EquationOccurrence>();
  const blocked = new Set<number>();
  const exhausted = new Set<number>();
  let pending: Map<number, ComponentRetryReason> | undefined;
  const recorded = readComponentRetries(graph);
  const invalidated = before && before !== graph
    ? invalidateChangedCertificates(before, graph, checkpoint) : undefined;
  const predecessor = registers?.allowsHeld && before ? checkpoint.predecessor : undefined;
  const sourceSeeds = predecessor && occurrences.size > 0
    ? seedChangedReaders(state.input, graph, registers?.isContextChanged, predecessor) : undefined;
  const enqueueReader = (id: number, reason: ComponentReach) => {
    const ordinal = occurrences.ordinal(id);
    if (graph.readerIds[ordinal] === id) queue.enqueue(ordinal, reason);
  };
  if (!sourceSeeds) {
    for (let ordinal = 0; ordinal < occurrences.size; ordinal++)
      queue.enqueue(ordinal, predecessor ? 'source or key journal' : 'no completed predecessor');
  } else {
    const precedingRetries = before?.componentEntries === graph.componentEntries ? recorded :
      before && readComponentRetries(before);
    if (before && precedingRetries)
      for (const [ordinal, { reason }] of precedingRetries)
        enqueueReader(before.readerIds[ordinal], reason);
    for (const reader of sourceSeeds) enqueueReader(reader, 'source or key journal');
    for (const ordinal of invalidated ?? []) queue.enqueue(ordinal, 'relation journal');
  }

  let root = layout;
  const borrowsPrefix = predecessor && sourceSeeds && !queue.isComplete;
  if (borrowsPrefix) {
    inheritRegisterPrefix(prefix, graph, predecessor, invalidated, registers?.areHeld === true, candidate?.predecessor);
    const starting = openRegisterPrefix(checkpoint);
    inheritRegisterPrefix(starting, graph, predecessor, invalidated, registers?.areHeld === true, candidate?.predecessor);
    const pinned: ProjectionState = {
      ...entry, ...starting, projectionPages: predecessor, candidateReach: candidate?.reach,
      checkpointPrefix: {},
    };
    if (pinned.checkpointPrefix) pinned.checkpointPrefix.state = pinned;
    ensureProjectionRecipes(state.computed, (field) => ensureProjectionRecipes(starting.computed).get(field));
    const address = candidate?.hasGeometryEdit === false && verifyTrace([before?.edges], [graph.edges]) &&
      !invalidated?.size && verifyTrace(UNSUPPLIED_ROOT, [starting.computed.has(layout.source.slot)])
      ? predecessor.slots.get(layout.source.slot) : undefined;
    const row = address === undefined ? undefined : predecessor.rows.read(address);
    const reopening: ProjectionState = { ...pinned, collectedProjection: layout, checkpointPrefix: {} };
    if (reopening.checkpointPrefix) reopening.checkpointPrefix.state = reopening;
    root = (row && readCheckpointContainer(
      row, reopening, predecessor, projectField, readCheckpointBranch,
    )) ?? projectField(pinned, state.input.blueprint.root, []);
  }
  let item: ReturnType<ComponentQueue['take']>;
  while ((item = queue.take()) !== undefined) {
    const { members: component } = item;
    const members = component.map((ordinal) => occurrences.read(ordinal));
    const isLoop =
      component.length > 1 || edges[component[0]].includes(component[0]);
    const topology = isLoop ? readComponentTopology(graph, component) : [];
    const isBlocked = component.some((ordinal) => edges[ordinal].some((writer) => blocked.has(writer)));
    const derivedMembers = members.filter((member): member is DerivedEquation => member.kind === 'derived');
    const leader = component[0];
    const key = graph.readerIds[leader];
    // A flag's change reaches its fields only through the journal, so it is compared with its row's
    // decision; a gate reads the prefix, so a layout that borrowed none names its targets again
    // (the journals pinned by proverScenes 5c, 8 and 8b).
    const earlier = members.map((member) => member.kind === 'derived'
      ? state.computed.get(member.rule.source.slot)
      : member.kind === 'flag'
        ? state.decisions.readCandidate(member.rule.key)?.value
        : state.decisions.get(member.rule.key));
    // A gate's evidence holds its prerequisites' decisions, which a diagnostic predecessor may have
    // left from a restored sweep; a flag's, like a formula's cell, names only its own reads.
    if (before && !registers?.allowsHeld)
      for (const member of members)
        if (member.kind === 'gate') state.decisions.writeCandidate(member.rule.key, undefined);
    if (isBlocked || (predecessor && sourceSeeds))
      for (const [index, member] of members.entries()) {
        const key = member.kind === 'derived' ? member.rule.source.slot : member.rule.key;
        const currentField = member.kind === 'derived' && !isBlocked
          ? findProjectedField(root, member.rule.pointer) : undefined;
        const unchangedRaw = currentField?.strategy === 'terminal' &&
          currentField.source.slot === key && !currentField.transition && !currentField.terminalSource &&
          Object.is(currentField.raw, currentField.held) &&
          currentField.derivedChoice?.schemaPath === (member.kind === 'derived' ? member.rule.expression.schemaPath : undefined);
        const absentGate = member.kind === 'gate' && member.rule.gate.kind !== 'if' &&
          !member.rule.gate.isNegated && earlier[index] === false;
        const removed = member.kind !== 'derived'
          ? isBlocked ? state.decisions.delete(key) : state.decisions.mask(key)
          : isBlocked ? state.computed.delete(key) :
            isLoop || state.computed.get(key)?.key.declaration === member.rule.expression.schemaPath
              ? state.computed.mask(key) : false;
        if (removed && !unchangedRaw && !absentGate && member.kind !== 'flag') root = repairProjection(state, root, {
          targets: member.targets,
          decision: member.kind === 'gate' ? member.rule.key : undefined,
          ...(member.kind === 'gate' && !member.hasUnlistedProjectionTargets &&
            { hasCompleteDecisionTargets: true }),
        });
      }
    if (isBlocked) {
      for (const ordinal of component) {
        blocked.add(ordinal);
        for (const reader of graph.readers[ordinal]) queue.enqueue(reader, 'blocked predecessor');
      }
      continue;
    }
    const heldLoop = predecessor && isLoop
      ? readCheckpointComponent(checkpoint, graph, component, invalidated) : undefined;
    let startingInputs: readonly unknown[] | undefined;
    const heldRoot = heldLoop && replayHeldComponent(
      state, heldLoop, root, budget, registers?.previouslyHeld.has(key) ?? false, () => {
        if (loops) startingInputs = members.map((member) =>
          readLoopFacts(state, member, root, layout, trimmed));
      },
    );
    if (heldRoot) {
      registers?.completedHeld.add(key);
      const heldStart = root;
      root = heldRoot;
      if (!borrowsPrefix)
        root = repairProjection(state, root, { targets: new Set(members.flatMap((member) => [...member.targets])) });
      if (loops) recordHeldLoop(loops, state, members, topology, heldStart, layout, trimmed,
        startingInputs, component.map((ordinal) => graph.readerRows[ordinal]));
      (pending ??= new Map()).set(leader, 'uncertified sweep');
      continue;
    }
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
      if (member.kind === 'derived' && !state.computed.has(member.rule.source.slot)) {
        const cell = checkpoint.readFormula(member.rule.source.slot);
        if (cell && Math.abs(cell.proof) === graph.readerIds[component[index]] + 1)
          checkpoint.writeFormula(member.rule.source.slot, undefined);
      }
    }
    if (!result.exhausted)
      certifyRegisterCells(state, derivedMembers, component.filter((_, index) =>
        members[index].kind === 'derived').map((ordinal) => graph.readerIds[ordinal]), root);
    let nextAttempt: ComponentRetryReason | undefined = isLoop ? 'uncertified sweep' : undefined;
    for (const [index, ordinal] of component.entries()) {
      const member = members[index];
      const fact = result.facts.get(member.rule.key);
      if (fact) facts.set(ordinal, fact);
      const withdrawal = result.withdrawn.get(member.rule.key);
      if (withdrawal) withdrawn.set(ordinal, withdrawal);
      const changed = hasRegisterChanged(state, member, earlier[index]);
      const cell = member.kind === 'derived' && state.computed.readCell(member.rule.source.slot);
      if (fact?.error || fact?.refusedValuePath !== undefined) nextAttempt = 'declaration retry';
      else if (!nextAttempt && (cell && cell.proof <= 0 ||
        member.kind !== 'derived' && state.decisions.readCandidate(member.rule.key)?.hasFreshInputs))
        nextAttempt = 'uncertified sweep';
      if (changed) for (const target of member.targets) state.journal?.registerTargets.add(target);
      if (changed || result.exhausted)
        for (const reader of graph.readers[ordinal])
          queue.enqueue(reader, result.exhausted ? 'blocked predecessor' : 'changed predecessor');
    }
    if (nextAttempt) (pending ??= new Map()).set(leader, nextAttempt);
    if (result.exhausted) {
      for (const member of component) {
        blocked.add(member);
        exhausted.add(member);
      }
    }
  }
  if (exhausted.size === 0) installComponentRetries(graph, recorded, pending, owner.journal);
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
    }
  }
  const defaultGraph = captureEquationGraph(occurrences, edges, trimmed);
  registers?.observeDecisions?.(state.decisions);
  const result: LayoutEquationResult = {
    root,
    computed: borrowsPrefix || state.computed.size ? state.computed : entry.computed,
    get equations() { return defaultGraph.equations; },
    edges,
    trimmed,
    defaultGraph,
    outcomes: [...facts].sort(([left], [right]) => left - right).map(([, fact]) => fact),
    withdrawn: [...withdrawn].sort(([left], [right]) => left - right).map(([, occurrence]) => occurrence),
    exhausted: exhaustedEquations,
  };
  layoutDrafts.set(result, { rows: checkpoint, decisions: state.decisions });
  return result;
};
