import type { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type {
  ExpressionInput,
  MountServices,
} from '../../contract/types/graphInput';
import type { Graph } from '../../graph/types/graph';
import type { SelectedFacts } from '../../graph/types/selection';
import type { Arrival } from './arrival';
import type { ParkedValue } from './parkedValue';

/** The form-level state: counters, flags, the journal and the lists an operation works through; no entry per occurrence. */

export interface SharedState {
  /** Candidates whose schema or presentation changed without requiring an output rebuild. */
  readingCandidates?: Set<number>;
  /** Latest failures per selected formula identity and mounted field. */
  selectedFailures?: Map<number, Map<ExpressionInput, unknown>>;
  /** Rule P1a: the position cells with a finite `rebindLevel`, the dirty list the flush empties. Kind: operation scratch. */
  readonly rebinds: number[];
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
  /** Places a whole write truncated in this operation; `dropVacatedOriginals` empties it at the end of settle. Kind: operation scratch. */
  readonly vacated: number[];
  /** The current operation is a clear verb, which ends every place it vacates with its original. Kind: operation scratch. */
  clearing: boolean;
  /** The validator condition service supplied at mount. */
  readonly guard?: MountServices['guard'];
  /**
   * The journal: every change an operation makes to persistent state, one entry per index of the parallel columns
   * `journalKind`, `journalColumn`, `journalAt` and `journalBefore`, appended by `journalWrite` and `journalCall`,
   * replayed backwards by `rollback` when an input cannot settle, so that it changes nothing. This column holds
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
  /** Rules that threw. Each keeps its value and runs again in the next operation, whatever it reads then. Kind: rule state. */
  readonly pending: Set<number>;
  /** Revision counter: the conditions queued between two layout decisions share one. Kind: stamp. */
  revision: number;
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
  /** Conditional fields reached by a liveness flip in the committed operation. Kind: operation scratch. */
  committedFlips?: readonly number[];
  /** Failures reported by attached direct gates, keyed by occurrence for this operation. Kind: operation scratch. */
  gateFailures?: Map<number, unknown>;
  /** Free occurrence ranges by template, reused by later instances. Kind: instance structure. */
  readonly freeRanges: Map<Graph, number[]>;
  /** Instances retired by the current operation, freed at its commit. Kind: operation scratch. */
  readonly retiredNow: [Graph, number][];
  /** The published copy of each stored container element of an array with no item template, by the stored element (never mutated in place), so an unchanged element keeps its published object across builds. Kind: de-duplication mark. */
  readonly bareCopies: WeakMap<object, unknown>;
  /** The stored object records that hold only what the object itself owns; any other record still holds the portions of its declared names. Kind: de-duplication mark. */
  readonly ownRecords: WeakSet<object>;
  /** Set when the last write's input held a container that is its own ancestor and was refused. Kind: operation scratch. */
  refusedInput: boolean;
  /** The refusal code of the last array verb (ARRAY_METHOD_ON_NON_ARRAY), else null. Kind: operation scratch. */
  verbRefusal: string | null;
  /** Conditions and selections to decide in the next layout step, ordered by rank. Kind: operation scratch. */
  readonly heap: RankedIndexHeap;
  /** Formulas whose observation may differ at the next wave. Kind: operation scratch. */
  readonly ruleQueue: Set<number>;
  /** Fields whose handler may observe another value at the next wave. Kind: operation scratch. */
  readonly handlerQueue: Set<number>;
  /** Formulas to run in this operation even if they observe what they did, because they threw. Kind: operation scratch. */
  readonly retries: Set<number>;
  /** Presentation rules to decide once the values have settled. Kind: operation scratch. */
  readonly flagQueue: Set<number>;
  /** Containers read by some expression whose output is out of date. Kind: operation scratch. */
  readonly publishQueue: Set<number>;
  /** Position cells whose target or resolution changed. Kind: operation scratch. */
  readonly cellQueue: Set<number>;
  /** Fields whose activity the next layout step decides. Kind: operation scratch. */
  readonly layoutQueue: Set<number>;
  /** Selections decided in the open layout step, applied after every condition of it. Kind: operation scratch. */
  readonly selected: Map<number, SelectedFacts>;
  /** Fields that appear or start over, whose value the open layout step still has to supply. Kind: operation scratch. */
  readonly entering: Set<number>;
  /** Address slots of a row that moved into another template: its fields continue there. Kind: operation scratch. */
  readonly carried: Set<number>;
  /** Values written to addresses that are not live, by address slot, until the next layout step ends. Kind: operation scratch. */
  readonly parked: Map<number, ParkedValue>;
  /** Objects stored with portions of names that only a condition declares, divided once the layout of the step is decided. Kind: operation scratch. */
  readonly loaded: number[];
  /** The rows the input added or moved, whose conditions are first read through the declarations of their position. Kind: operation scratch. */
  readonly arrivals: Map<number, Arrival>;
  /** Arrays that show for the first reading only: when the layout step opens one, its rows open with it. Kind: operation scratch. */
  readonly foreseen: Set<number>;
  /** The row the input inserted without a value, which may start as an empty container. Kind: operation scratch. */
  insertedItem: number | undefined;
  /** Extra keys and values an appearing object brought, by address slot. Kind: operation scratch. */
  readonly heldRecords: Map<number, Readonly<Record<string, unknown>>>;
  /** Length each array was given by a write of the open wave, before protection; a later write of the wave past it is void. Kind: operation scratch. */
  readonly writtenExtents: Map<number, number>;
  /** Who writes now: the caller's input, a reaction, or a field that appears (constants/writePhase). Kind: operation scratch. */
  writePhase: number;
  /** Number of live fields. Kind: rule state. */
  liveCount: number;
  /** The rules and conditions that changed in the last wave, which a failed input reports. Kind: operation scratch. */
  readonly restless: Set<number>;
  /** The fields whose handler ran in the last wave, reported likewise. Kind: operation scratch. */
  readonly restlessHandlers: Set<number>;
  /** Whether a field left with an observation since the last wave; the next wave then still changes something. Kind: operation scratch. */
  hasForgotten: boolean;
  /** The limit that ended the settlement; undefined while none did. Kind: operation scratch. */
  exceeded: 'waveLimit' | 'structureLimit' | undefined;
}
