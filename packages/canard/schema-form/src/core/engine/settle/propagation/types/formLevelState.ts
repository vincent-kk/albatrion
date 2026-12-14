import type { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { MountServices } from '../../types/engineContract/formInput';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { BudgetParticipant } from './budgetParticipant';
import type { Aside } from './aside';
import type { ExpressionInput } from '../../types/engineContract/formInput';
import type { DepartureCallbacks } from './departureCallbacks';
import type { Graph } from './graph';
import type { SelectedExit } from './selection';

/** The form-level state: counters, flags, the journal and the lists an operation works through; no entry per occurrence. */

export interface FormLevelState {
  /** Candidates whose schema or presentation changed without requiring an output rebuild. */
  readingCandidates?: Set<number>;
  /** Previous exit settings captured before a selected fact changes. */
  exitAtBase?: Map<number, SelectedExit>;
  /** Revision of the last change to a selected formula's dependency chain. */
  selectionTopoAt?: number;
  /** Values installed while loading, including a default of the load. */
  loadInitial?: Map<number, unknown>;
  /** Latest failures per selected formula identity and mounted field. */
  selectedFailures?: Map<number, Map<ExpressionInput, unknown>>;
  /** Formula keys to forget when a Solve ends while their rule is detached. */
  detachedRules?: Set<number>;
  /** Rule P1a: the position cells with a finite `rebindLevel`, the dirty list the flush empties. Kind: operation scratch. */
  readonly rebinds: number[];
  /** The propagation work list carried between operations (MODEL 228): candidates reached without a verification; an entry is pending while it is attached and reached later than it was verified, and every settlement starts from it. Kind: rule state. */
  readonly pending: number[];
  /** Exhausted declarations at detection, or null after an operation without a budget error. */
  error: readonly BudgetParticipant[] | null;
  /** MODEL 345, 98: x0 is the state at the entry of operation `baselineOp`, the operation after the last one whose checkpoint was a solution (a failed first Solve keeps it). Kind: rule state. */
  baselineOp: number;
  /** Fields whose liveness flipped in this operation. Kind: operation scratch. */
  readonly flipped: number[];
  /** Fields that flipped since the end of the last Solve. Kind: operation scratch. */
  readonly solveFlips: number[];
  /** Journal length after the caller's install. Kind: operation scratch. */
  installMark: number;
  /** The load data (MODEL lines 92, 411). Kind: rule state. */
  loadData: ModelValue;
  /** Originals replaced by the current load, needed to describe the lifetimes that end. Kind: operation scratch. */
  previousOriginals?: { readonly loadData: ModelValue; readonly items: Map<number, ModelValue> };
  /** Places a whole write truncated in this operation; `dropVacatedOriginals` empties it at the end of settle. Kind: operation scratch. */
  readonly vacated: number[];
  /** The current operation is a clear verb, which ends every place it vacates with its original (MODEL 86). Kind: operation scratch. */
  clearing: boolean;
  /** The current operation runs with automatic writes off. Kind: operation scratch. */
  manual: boolean;
  /** The form's weakest departure setting, supplied for the current operation. Kind: operation scratch. */
  unsetOnInactive: boolean;
  /** The validator condition service supplied at mount. */
  readonly guard?: MountServices['guard'];
  /** Batch nesting depth. Kind: operation scratch. */
  /** Published value at the batch start of each node notified in a batch. Kind: operation scratch. */
  /**
   * The journal: every change an operation makes to persistent state, one entry per index of the parallel columns
   * `journalKind`, `journalColumn`, `journalAt` and `journalBefore`, appended by `journalWrite` and `journalCall`,
   * replayed backwards by `replayEntry` when a loop exhausts so that the operation changes nothing. This column holds
   * each entry's kind (constants/journalKinds); its length is the journal's length. Kind: operation scratch.
   */
  readonly journalKind: number[];
  /** Journal: the column a write entry wrote; `journalUndo` for an entry that restores by a function. Kind: operation scratch. */
  readonly journalColumn: unknown[][];
  /** Journal: the index a write entry wrote; the place of its function in `journalUndo` for any other entry. Kind: operation scratch. */
  readonly journalAt: number[];
  /** Journal: the earlier value a write entry restores; undefined for any other entry. Kind: operation scratch. */
  readonly journalBefore: unknown[];
  /** Journal: the functions of the entries that restore by calling one, in entry order. Kind: operation scratch. */
  readonly journalUndo: (() => void)[];
  /** Rule fields whose reading or attachment changed since the last layer, deduped by layer. Kind: operation scratch. */
  readonly ruleTouched: number[];
  /** Injection layer counter of the current operation. Kind: operation scratch. */
  layer: number;
  /** Load protection (MODEL lines 387, 393): slots with an accepted initial value. Kind: rule state. */
  readonly protectedSlots: Set<number>;
  /** Revision counter: one per Solve step. Kind: stamp. */
  revision: number;
  /** Operation counter (an operation spans several revisions when defaults fill). Kind: stamp. */
  operation: number;
  /** Load scope (MODEL line 391): a derived field with a supplied initial value holds it. Kind: operation scratch. */
  loading: boolean;
  /** The queue: occurrences ordered by rank. Kind: operation scratch. */
  readonly heap: RankedIndexHeap;
  /** Occurrences listed for the commit's rebuild and notification. Kind: operation scratch. */
  readonly changed: number[];
  /** Appeared fields whose declarations can supply a default. Kind: operation scratch. */
  readonly appeared: number[];
  /** The address slots the current operation's write supplied (cleared per operation). Kind: operation scratch. */
  readonly supplied: Set<number>;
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
  /** Conditional fields reached by a liveness flip in the committed operation. Kind: operation scratch. */
  committedFlips?: readonly number[];
  /** Registered departure callbacks for this operation only. Kind: operation scratch. */
  departureCallbacks: DepartureCallbacks | undefined;
  /** Failures reported by attached direct gates, keyed by occurrence for this operation. Kind: operation scratch. */
  gateFailures?: Map<number, unknown>;
  /** Free occurrence ranges by template, reused by later instances. Kind: instance structure. */
  readonly freeRanges: Map<Graph, number[]>;
  /** Instances retired by the current operation, freed at its commit. Kind: operation scratch. */
  readonly retiredNow: [Graph, number][];
  /** The published copy of each stored container element of an array with no item template, by the stored element (never mutated in place), so an unchanged element keeps its published object across builds. Kind: de-duplication mark. */
  readonly bareCopies: WeakMap<object, unknown>;
  /** MODEL 84: kept subtrees set aside by an admission of another node type in this operation: the address, the entering occurrence, the node type that held the address at entry, and each set-aside slot with its source and holder as they were before the admission (the address's own first). Kind: operation scratch. */
  readonly asides: Aside[];
  /** MODEL 345: the selected checkpoint is the diagnostic readings of a failed first Solve. Kind: operation scratch. */
  diagnostic: boolean;
  /** MODEL 65: set when the last write's input held a container that is its own ancestor and was refused. Kind: operation scratch. */
  refusedInput: boolean;
  /** MODEL 86: the refusal code of the last array verb (ARRAY_METHOD_ON_NON_ARRAY), else null. Kind: operation scratch. */
  verbRefusal: string | null;
}
