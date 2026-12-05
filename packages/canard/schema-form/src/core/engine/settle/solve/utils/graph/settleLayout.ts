import type { DerivedEquation } from '../../types/equation';
import type { CertifiedInstalledFormula } from '../../types/certifiedInstalledFormula';
import type { EquationFact } from '../../types/equationFact';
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
import { inheritRegisterPrefix } from './settleLayout/registers/inheritRegisterPrefix';
import { hasInstalledFormulaRetry } from './settleLayout/registers/hasInstalledFormulaRetry';
import { openRegisterPrefix } from './settleLayout/registers/openRegisterPrefix';
import { readCheckpointComponent } from './settleLayout/registers/readCheckpointComponent';
import { readComponentTopology } from './settleLayout/registers/readComponentTopology';
import { replayHeldComponent } from './settleLayout/registers/replayHeldComponent';
import { recordHeldLoop } from './settleLayout/registers/recordHeldLoop';
import { seedChangedReaders } from './settleLayout/registers/seedChangedReaders';
import { resolveLayoutGraph } from './settleLayout/resolveLayoutGraph';
import { settleLoop } from './settleLayout/settleLoop';
import { readLoopFacts } from './settleLayout/settleLoop/readLoopFacts';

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
  const blocked = new Set<number>();
  const exhausted = new Set<number>();
  let pending: Map<number, ComponentRetryReason> | undefined;
  const recorded = readComponentRetries(graph);
  const invalidated = before && before !== graph
    ? invalidateChangedCertificates(before, graph, checkpoint) : undefined;
  const predecessor = registers?.allowsHeld && before ? checkpoint.predecessor : undefined;
  const sourceSeeds = predecessor && occurrences.size > 0
    ? seedChangedReaders(state.input, graph, registers?.isContextChanged, predecessor) : undefined;
  const installedFormulas = new Set<number>();
  const enqueueReader = (id: number, reason: ComponentReach) => {
    const ordinal = occurrences.ordinal(id);
    if (graph.readerIds[ordinal] === id) queue.enqueue(ordinal, reason);
  };
  if (!sourceSeeds || !predecessor) {
    for (let ordinal = 0; ordinal < occurrences.size; ordinal++)
      queue.enqueue(ordinal, predecessor ? 'source or key journal' : 'no completed predecessor');
  } else {
    const precedingRetries = before?.componentEntries === graph.componentEntries ? recorded :
      before && readComponentRetries(before);
    if (before && precedingRetries)
      for (const [ordinal, { reason }] of precedingRetries) {
        const reader = before.readerIds[ordinal];
        const current = occurrences.ordinal(reader);
        if (reason === 'uncertified sweep' && registers?.areHeld &&
          !sourceSeeds.has(reader) && graph.readerIds[current] === reader && !invalidated?.has(current) &&
          hasInstalledFormulaRetry(state.input, before, ordinal, predecessor))
          installedFormulas.add(current);
        enqueueReader(reader, reason);
      }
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
    const address = candidate?.hasGeometryEdit === false && before?.edges === graph.edges &&
      !invalidated?.size && !starting.computed.has(layout.source.slot)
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
    for (const { rule } of derivedMembers) checkpoint.noteFormulaCandidate(rule.source.slot);
    const leader = component[0];
    const key = graph.readerIds[leader];
    const earlier = members.map((member) => member.kind === 'gate'
      ? state.decisions.get(member.rule.key) : state.computed.get(member.rule.source.slot));
    if (before && !registers?.allowsHeld)
      for (const member of members)
        if (member.kind === 'gate') state.decisions.writeCandidate(member.rule.key, undefined);
    if (isBlocked || (predecessor && sourceSeeds))
      for (const [index, member] of members.entries()) {
        const key = member.kind === 'gate' ? member.rule.key : member.rule.source.slot;
        const currentField = member.kind === 'derived' && !isBlocked
          ? findProjectedField(root, member.rule.pointer) : undefined;
        const unchangedRaw = currentField?.strategy === 'terminal' &&
          currentField.source.slot === key && !currentField.transition && !currentField.terminalSource &&
          Object.is(currentField.raw, currentField.held) &&
          currentField.derivedChoice?.schemaPath === (member.kind === 'derived' ? member.rule.expression.schemaPath : undefined);
        const absentGate = member.kind === 'gate' && member.rule.gate.kind !== 'if' &&
          !member.rule.gate.isNegated && earlier[index] === false;
        const removed = member.kind === 'gate'
          ? isBlocked ? state.decisions.delete(key) : state.decisions.mask(key)
          : isBlocked ? state.computed.delete(key) :
            isLoop || state.computed.get(key)?.key.declaration === member.rule.expression.schemaPath
              ? state.computed.mask(key) : false;
        if (removed && !unchangedRaw && !absentGate) root = repairProjection(state, root, {
          targets: member.targets,
          decision: member.kind === 'gate' ? member.rule.key : undefined,
          ...(member.kind === 'gate' && !member.hasUnlistedProjectionTargets &&
            { hasCompleteDecisionTargets: true }),
        });
      }
    if (isBlocked) {
      for (const ordinal of component) {
        blocked.add(ordinal);
        for (const reader of graph.readers[ordinal]) {
          installedFormulas.delete(reader);
          queue.enqueue(reader, 'blocked predecessor');
        }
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
    const componentState: LayoutProjectionState & CertifiedInstalledFormula =
      installedFormulas.has(leader) && derivedMembers[0]
        ? { ...state, installedFormulaSlot: derivedMembers[0].rule.source.slot } : state;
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
        : settleComponent(componentState, root, members, isLoop ? budget : undefined);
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
      const after = member.kind === 'gate' ? state.decisions.get(member.rule.key) :
        state.computed.get(member.rule.source.slot);
      const prior = earlier[index];
      const changed = typeof prior === 'object' && typeof after === 'object'
        ? !Object.is(prior.value, after.value) || prior.strategy !== after.strategy ||
          prior.isFormula !== after.isFormula || prior.isInitialHold !== after.isInitialHold ||
          prior.key.declaration !== after.key.declaration
        : !Object.is(prior, after);
      const cell = member.kind === 'derived' && state.computed.readCell(member.rule.source.slot);
      if (fact?.error || fact?.refusedValuePath !== undefined) nextAttempt = 'declaration retry';
      else if (!nextAttempt && (cell && cell.proof <= 0 ||
        member.kind === 'gate' && state.decisions.readCandidate(member.rule.key)?.hasFreshInputs))
        nextAttempt = 'uncertified sweep';
      if (changed || result.exhausted)
        for (const reader of graph.readers[ordinal]) {
          installedFormulas.delete(reader);
          queue.enqueue(reader, result.exhausted ? 'blocked predecessor' : 'changed predecessor');
        }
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
  return {
    root,
    computed: borrowsPrefix || state.computed.size ? state.computed : entry.computed,
    get equations() { return defaultGraph.equations; },
    edges,
    trimmed,
    defaultGraph,
    outcomes: [...facts].sort(([left], [right]) => left - right).map(([, fact]) => fact),
    exhausted: exhaustedEquations,
  };
};
