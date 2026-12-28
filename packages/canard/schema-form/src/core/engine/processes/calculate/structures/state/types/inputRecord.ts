import type { ExpressionInput } from '../../contract/types/graphInput';
import type { ModelValue } from '../../contract/types/modelData';
import type { Report } from '../../contract/types/operationOutcome';
import type { Graph } from '../../graph/types/graph';
import type { InjectionState } from './injectionState';
import type { SettlementWork } from './settlementWork';

/** A source of deferred reports that is read when the settlement ends. */
export type ReportSource = 'failure' | 'injection';

/**
 * Everything one input notes for itself. `closeInput` replaces all of it at once when the input has ended, settled or
 * not, so a member added here is emptied without a line of its own. A list of one wave or one layout step is emptied by
 * its reader as well. What the next input reads does not belong here, and neither does the journal, which the snapshot
 * shares (`SharedState`). Kind of every member: operation scratch.
 */
export interface InputRecord {
  /** Sources with pending reports, allocated on the first report. */
  reportSources: Set<ReportSource> | undefined;
  /** Caller reports in invocation order. */
  inputReports: Report[] | undefined;
  /** Writes refused because a function the form called attempted them while the input settled. */
  refusedWrites: Extract<Report, { kind: 'writeRefused' }>[] | undefined;
  /** What handlers and other automatic writes note, from the start of the operation in a form that needs it. */
  injections: InjectionState | undefined;
  /** Candidates whose schema, presentation or rows changed, which need a new reading even where the output stays; undefined in a form without conditions. */
  readonly readingCandidates: Set<number> | undefined;
  /** Latest failures per selected formula identity and mounted field. */
  selectedFailures: Map<number, Map<ExpressionInput, unknown>> | undefined;
  /** Latest cause of each formula or flag that threw and has not returned since, keyed by occurrence. */
  ruleFailures: Map<number, unknown> | undefined;
  /** Failures reported by attached direct gates, keyed by occurrence. */
  gateFailures: Map<number, unknown> | undefined;
  /** Set when the written value held a container that is its own ancestor and was refused. */
  refusedInput: boolean;
  /** Originals replaced by the current load, needed to describe the lifetimes that end. */
  previousOriginals:
    | {
        readonly loadData: ModelValue;
        readonly items: Map<number, ModelValue>;
      }
    | undefined;
  /** The slots whose stored source the operation set, in order of first touch. */
  readonly sourceTouched: number[];
  /** The stored source of each touched slot at its first touch, parallel to `sourceTouched`. */
  readonly sourceBefore: unknown[];
  /** What the settlement still has to do. */
  readonly work: SettlementWork;
  /** The position cells whose way has to be followed again: new ones, and those a list told of another row. The flush empties it. */
  readonly rebinds: Set<number>;
  /** Fields whose liveness flipped. */
  readonly flipped: number[];
  /** The flipped fields once the operation has closed, an outer one first; undefined in a form whose layout is fixed. */
  committedFlips: readonly number[] | undefined;
  /** Instances the operation retired, freed at its commit. */
  readonly retiredNow: [Graph, number][];
  /** Occurrences listed for the commit's rebuild and notification. */
  readonly changed: number[];
  /** The containers the commit rebuilds, indexed by containment depth and visited deepest first. */
  readonly buckets: number[][];
  /**
   * Per container the commit rebuilds, the occurrences through which `listRebuilds` reached it (each once), read by
   * `repairOutput`. A map: a new list indexed by occurrence would have to be written far past its end.
   */
  readonly childOccurrences: Map<number, number[]>;
  /** Occurrences the commit published (values and flags). */
  lastNotify: readonly number[];
}
