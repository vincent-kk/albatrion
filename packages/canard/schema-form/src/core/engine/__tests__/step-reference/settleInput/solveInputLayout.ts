import { advanceDerived } from '../advanceDerived';
import type { CompiledTemplate } from '../compileSchema/compiledTemplate';
import { indexReadings } from '../indexReadings';
import { listFields } from '../listFields';
import { pruneCapacity } from '../pruneCapacity';
import type { SolveContext, Solved } from '../solve';
import type { Reading, Slot, State } from '../types';
import type { SettlementWork } from './SettlementWork';
import { refreshSources } from './refreshSources';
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
  counts: Map<string, number>;
  /** Whether this operation materializes automatic writes. */
  automatic: 'on' | 'off';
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
  } = input;
  work.fields = listFields(template, sources);
  const context = {
    ...solveContext,
    previous: work.prior,
    whole: work.whole,
    closing: {
      supplied: work.supplied,
      replacements: work.replacements,
      previous: work.current?.projection.terminalSources,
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
      field.slot.lineage = new Map(work.lineage);
    }
    if (reading?.isLive) work.liveDuringSolve.add(field.slot.instance);
  }
  work.prior = indexReadings(solved.projection.readings);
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
