import type { BoundRanks } from '../../../../../foundations/utils/ranks/boundRanks';
import type { PlacedWay } from '../../graph/types/graphAdmission';
import type { Snapshot } from './snapshot';
import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type { MountServices } from '../../contract/types/graphInput';
import type { Graph } from '../../graph/types/graph';
import type { JournaledColumn } from '../constants/journaledColumns';

/**
 * What a form keeps from one input to the next beside its columns, or shares with its snapshot: counters, loaded data,
 * caches and the journal. No entry per occurrence.
 */
export interface SharedState {
  /** The form the conditions of the open layout step read: the state as the step found it. Kind: operation scratch. */
  readonly snapshot: Snapshot;
  /** What the conditions have decided, whichever form reads them: `solved` of the state. */
  readonly decisions: readonly unknown[];
  /** Entries the state changed since `snapshot` was moved, each with the names of its record that may have changed. */
  readonly staleOccurrences: Map<number, 'every' | readonly string[]>;
  /** The operation whose entry state liveness and holders are compared with: the current one, or 0 for a form's first input, which is compared with a form that shows nothing. Kind: rule state. */
  baselineOp: number;
  /** The load data. Kind: rule state. */
  loadData: ModelValue;
  /** The validator condition service supplied at mount. */
  readonly guard?: MountServices['guard'];
  /**
   * The journal: what an operation has to put back when it cannot settle, one entry per index of the parallel columns
   * `journalColumn`, `journalAt` and `journalBefore`, appended by `journalWrite` and `journalCall` and replayed
   * backwards by `rollback`. This column names the column a write entry saved; undefined for an entry that restores by
   * a function. The journal ends with its input too, but `closeInput` empties it in place: a rule that reads through the
   * snapshot can register itself with another place (`readRecursiveConsumed`), and the snapshot has no journal of its
   * own. Kind: operation scratch.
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
  /** Free occurrence ranges by template, reused by later instances. Kind: instance structure. */
  readonly freeRanges: Map<Graph, number[]>;
  /** What the ranks of an installed template that its place completes are there, by its instance map. Kind: memo. */
  readonly installedRanks: WeakMap<
    readonly number[],
    {
      /** The way each root declaration applies at the place. */
      readonly ways: readonly PlacedWay[];
      /** The ranks of the next such template outwards. */
      readonly around: BoundRanks | undefined;
      /** The ranks from the root of the form. */
      readonly ranks: BoundRanks;
    }
  >;
  /** The published copy of each stored array or object that an array holds at a position without a field, by the stored value (never mutated in place), so an unchanged value keeps its published object. */
  readonly publishedCopies: WeakMap<object, unknown>;
  /** The same for the outputs rules and handlers read, also of what an object holds at an undeclared key. Kind: memo. */
  readonly solvedCopies: WeakMap<object, unknown>;
  /**
   * The stored object records whose every name reads as a key of the object; any other record still holds the portions
   * of its declared names. Whether a record still has to be divided is what `loaded` says. Holds only records the engine
   * made, each marked as it is made: a mark on the caller's data or on a record the form holds already would outlast a
   * rollback, and the first hold at every address that data reaches.
   * Kind: de-duplication mark.
   */
  readonly ownRecords: WeakSet<object>;
  /** Number of live fields. Kind: rule state. */
  liveCount: number;
}
