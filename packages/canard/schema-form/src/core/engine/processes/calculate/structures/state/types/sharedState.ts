import type { Snapshot } from './snapshot';
import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type {
  ExpressionInput,
  MountServices,
} from '../../contract/types/graphInput';
import type { Graph } from '../../graph/types/graph';
import type { JournaledColumn } from '../constants/journaledColumns';
import type { SettlementWork } from './settlementWork';

/** The form-level state: counters, flags, the journal and the lists an operation works through; no entry per occurrence. */

export interface SharedState {
  /** The form the conditions of the open layout step read: the state as the step found it. Kind: operation scratch. */
  readonly snapshot: Snapshot;
  /** What the conditions have decided, whichever form reads them: `solved` of the state. */
  readonly decisions: readonly unknown[];
  /** Entries the state changed since `snapshot` was moved, each with the names of its record that may have changed. */
  readonly staleOccurrences: Map<number, 'every' | readonly string[]>;
  /** Candidates whose schema, presentation or rows changed, which need a new reading even where the output stays. */
  readingCandidates?: Set<number>;
  /** Latest failures per selected formula identity and mounted field. */
  selectedFailures?: Map<number, Map<ExpressionInput, unknown>>;
  /** The position cells whose way has to be followed again: new ones, and those a list told of another row. The flush empties it. Kind: operation scratch. */
  readonly rebinds: Set<number>;
  /** The operation whose entry state liveness and holders are compared with: the current one, or 0 for a form's first input, which is compared with a form that shows nothing. Kind: rule state. */
  baselineOp: number;
  /** Fields whose liveness flipped in this operation. Kind: operation scratch. */
  readonly flipped: number[];
  /** The load data. Kind: rule state. */
  loadData: ModelValue;
  /** Originals replaced by the current load, needed to describe the lifetimes that end. Kind: operation scratch. */
  previousOriginals?: {
    readonly loadData: ModelValue;
    readonly items: Map<number, ModelValue>;
  };
  /** The validator condition service supplied at mount. */
  readonly guard?: MountServices['guard'];
  /**
   * The journal: what an operation has to put back when it cannot settle, one entry per index of the parallel columns
   * `journalColumn`, `journalAt` and `journalBefore`, appended by `journalWrite` and `journalCall` and replayed
   * backwards by `rollback`. This column names the column a write entry saved; undefined for an entry that restores by
   * a function. Kind: operation scratch.
   */
  readonly journalColumn: (JournaledColumn | undefined)[];
  /** Journal: the index a write entry wrote; the place of its function in `journalUndo` for any other entry. Kind: operation scratch. */
  readonly journalAt: number[];
  /** Journal: the earlier value a write entry restores; undefined for any other entry. Kind: operation scratch. */
  readonly journalBefore: unknown[];
  /** Journal: the functions of the entries that restore by calling one, in entry order. Kind: operation scratch. */
  readonly journalUndo: (() => void)[];
  /** Rules that threw. Each keeps its value and runs again in the next operation, whatever it reads then. Kind: rule state. */
  readonly pending: Set<number>;
  /** Revision counter: the conditions queued between two layout decisions share one. Kind: stamp. */
  revision: number;
  /**
   * Container revision counter: `markSource` raises it whenever a source around fields is written, and `beginOperation`,
   * because a rollback puts sources back without a mark. Whoever writes such a source another way raises it too. Kind: stamp.
   */
  containerRevision: number;
  /**
   * Observation counter: the formulas queued between two waves share one. Whoever takes `ruleQueue` raises it, or a
   * formula queued again in the same input is taken for listed (`enqueue`). Kind: stamp.
   */
  observation: number;
  /** Operation counter (an operation spans several revisions). Kind: stamp. */
  operation: number;
  /** Occurrences listed for the commit's rebuild and notification. Kind: operation scratch. */
  readonly changed: number[];
  /** The containers the commit rebuilds, indexed by containment depth and drained deepest first; each emptied list is kept for the next commit, so a commit allocates no list for a depth an earlier commit reached. Kind: operation scratch. */
  readonly buckets: number[][];
  /**
   * Per container occurrence, the occurrences through which `listRebuilds` reached it in this commit (each once), read by
   * `refreshTwin` and emptied by `rebuildOutputs` when it drains the container; each emptied list is kept for the next
   * commit. Kind: operation scratch.
   */
  readonly childOccurrences: number[][];
  /** The slots whose stored source the current operation set, in order of first touch (cleared by the caller before each operation). Kind: operation scratch. */
  readonly sourceTouched: number[];
  /** The stored source of each touched slot at its first touch, parallel to `sourceTouched`. Kind: operation scratch. */
  readonly sourceBefore: unknown[];
  /** Occurrences the last commit published (values and flags). Kind: operation scratch. */
  lastNotify: readonly number[];
  /** Conditional fields reached by a liveness flip in the committed operation (cleared before each operation). Kind: operation scratch. */
  committedFlips?: readonly number[];
  /** Latest cause of each formula or flag that threw and has not returned since, keyed by occurrence for this operation. Kind: operation scratch. */
  ruleFailures?: Map<number, unknown>;
  /** Failures reported by attached direct gates, keyed by occurrence for this operation. Kind: operation scratch. */
  gateFailures?: Map<number, unknown>;
  /** Free occurrence ranges by template, reused by later instances. Kind: instance structure. */
  readonly freeRanges: Map<Graph, number[]>;
  /** Instances retired by the current operation, freed at its commit. Kind: operation scratch. */
  readonly retiredNow: [Graph, number][];
  /** The published copy of each stored array or object that an array holds at a position without a field, by the stored value (never mutated in place), so an unchanged value keeps its published object. */
  readonly publishedCopies: WeakMap<object, unknown>;
  /**
   * The stored object records whose every name reads as a key of the object; any other record still holds the portions
   * of its declared names. Whether a record still has to be divided is what `loaded` says. Holds only records the engine
   * made, each marked as it is made: a mark on the caller's data or on a record the form holds already would outlast a
   * rollback, and the first hold at every address that data reaches.
   * Kind: de-duplication mark.
   */
  readonly ownRecords: WeakSet<object>;
  /** Set when the last write's input held a container that is its own ancestor and was refused. Kind: operation scratch. */
  refusedInput: boolean;
  /** What the running settlement still has to do; nothing is left in it between operations. Kind: operation scratch. */
  work: SettlementWork;
  /** Number of live fields. Kind: rule state. */
  liveCount: number;
}
