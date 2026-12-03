import { advanceDerived } from '../advanceDerived';
import type { CompiledTemplate } from '../compileSchema/compiledTemplate';
import { createLineage } from '../createLineage';
import { listFields } from '../listFields';
import { pruneCapacity } from '../pruneCapacity';
import type { SolveContext, Solved } from '../solve';
import type { BudgetLedger, Reading, Slot, State } from '../types';
import type { SettlementWork } from './SettlementWork';
import type { OpeningSource } from './openingSource';
import { readWorkingBaseline } from './readWorkingBaseline';
import { refreshSources } from './refreshSources';
import { reconstructCommittedLoops } from './solveInputLayout/reconstructCommittedLoops';
import { solveOccurrenceLayout } from './solveOccurrenceLayout';
import type { CandidatePosition } from './solveOccurrenceLayout/candidatePosition';

/** Stable inputs used across every Solve of a settlement. */
interface Input {
  /** Form schema and declared topology. */
  template: CompiledTemplate;
  /** Current source tree. */
  sources: Slot;
  /** Solver settings shared by layout passes. */
  solveContext: Omit<SolveContext, 'previous' | 'whole'>;
  /** First-solve instance readings, used for the lifetime boundary. */
  startByInstance: Map<number, Reading>;
  /** Stored candidates whose addresses belonged to another field at the last commit. */
  shadowed: ReadonlySet<number>;
  /** Slots already assigned a revived identity. */
  refreshed: Set<number>;
  /** Candidate working sources of aligned occurrences in this operation. */
  positions: WeakMap<Slot, CandidatePosition>;
  /** Keys advanced by successful derived calculations. */
  memory: State['memory'];
  /** Allocates new or revived lifetimes. */
  allocate: () => number;
  /** Reaction counts held for the entire settlement. */
  counts: BudgetLedger;
  /** Whether this operation materializes automatic writes. */
  automatic: 'on' | 'off';
  /** Terminal input anchors held through every pass of the operation. */
  openings?: Map<number, OpeningSource>;
  /** Incoming successful state and stored sources before this operation's writes. */
  baseline?: State;
}

/**
 * Solve the current layout and advance derived memory on success.
 * @param work - Current settlement layout and previous Solve.
 * @param input - Stable solver inputs and operation-owned storage.
 * @returns Result of state-type computation before change-type effects.
 */
export function solveInputLayout(work: SettlementWork, input: Input): Solved {
  const {
    template,
    sources,
    solveContext,
    allocate,
    refreshed,
    startByInstance,
    shadowed,
    memory,
    counts,
    automatic,
    positions,
    openings,
    baseline,
  } = input;
  work.fields = listFields(template, sources);
  for (const { path, slot } of work.fields) {
    const opening = openings?.get(slot.id);
    if (!opening || !work.replacements?.has(slot)) continue;
    opening.terminalSource = work.replacements.get(slot);
    if (work.current?.projection.readings.get(path)?.strategy === 'terminal') {
      opening.source = opening.terminalSource;
      solveContext.loadInitial?.clearDefaults(path);
    }
  }
  const preceding = work.current;
  const context = {
    ...solveContext,
    previous: work.prior,
    whole: work.whole,
    reconstructPrecedingLoops: preceding
      ? () => preceding.completedLoops?.filter(({ needsRetry }) => !needsRetry) ?? []
      : baseline?.committed.size
        ? () => reconstructCommittedLoops(template, baseline, solveContext)
        : undefined,
    closing: {
      supplied: work.supplied,
      replacements: work.replacements,
      previous: work.current?.projection.terminalSources,
      openings,
    },
  };
  const solved = solveOccurrenceLayout(
    template,
    sources,
    context,
    allocate,
    work.lineage,
    counts,
    work.supplied,
    positions,
    work.callerSupplied,
    openings,
  );
  if (solved.error) return solved;
  work.fields = listFields(template, sources);
  for (const field of work.fields) {
    const reading = solved.projection.bySlot.get(field.slot.id);
    const initial = startByInstance.get(field.slot.instance);
    if (
      reading?.isLive &&
      !initial?.isLive &&
      (initial !== undefined || shadowed.has(field.slot.id)) &&
      !refreshed.has(field.slot.id)
    ) {
      refreshed.add(field.slot.id);
      reading.instance = field.slot.instance = allocate();
      field.slot.lineage = createLineage([
        field.parent?.slot.lineage,
        work.lineage,
      ]);
      const opening = openings?.get(field.slot.id);
      if (opening) opening.instance = field.slot.instance;
    }
    if (reading?.isLive) work.liveDuringSolve.add(field.slot.instance);
  }
  work.prior = readWorkingBaseline(work.fields, solved.projection, work.prior);
  advanceDerived(
    work.fields,
    solved.projection,
    memory,
    allocate,
    work.lineage,
    automatic,
  );
  pruneCapacity(work.fields);
  work.fields = listFields(template, sources);
  refreshSources(
    template,
    sources,
    solved.projection.readings,
    true,
    solved.projection.terminalSources,
  );
  work.whole = new Set();
  work.supplied = new WeakMap();
  work.replacements = undefined;
  work.current = solved;
  return solved;
}
