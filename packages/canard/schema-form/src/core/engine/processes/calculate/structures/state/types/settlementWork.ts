import type { RuleMemory } from './ruleMemory';
import type { SelectedFacts } from '../../graph/types/selection';
import type { ParkedValue } from './parkedValue';
import type { WorkHeap, WorkList, WorkMap } from './workList';

/** The answers of each leaf comparison about two objects, by the object read now and the one read last. */
export type ComparedPairs = Map<
  (left: unknown, right: unknown) => boolean,
  WeakMap<object, WeakMap<object, boolean>>
>;

/**
 * The queues and notes of one settlement. They go with the record of the input (`InputRecord`), whatever is left in them.
 * A list whose entries a later step handles is a `WorkList`, a `WorkMap` or a `WorkHeap`, which can only be read by asking
 * what has ended. The others are looked up by address or number, or tell why they are none.
 */
export interface SettlementWork {
  /** Conditions and selections to decide in the next layout step, ordered by rank. */
  readonly heap: WorkHeap;
  /** Formulas whose observation may differ at the next wave. */
  readonly ruleQueue: WorkList;
  /** Fields whose handler may observe another value at the next wave. */
  readonly handlerQueue: WorkList;
  /**
   * How far the conditions of the open layout step could read below each container the step asked about, as the first
   * position out of reach (`readReach`). A list admits the rows before it. A named field has the position -1, so an object
   * with that extent admits none. The next step admits the others. The answers are looked up by container, and the one
   * reader of all of them passes over a container that is not live, an ended one included (`queueUnreached`).
   */
  readonly reaches: Map<number, number>;
  /**
   * Every list with more rows than its value has (`items.length > members`), which a layout step chose; the next step ends
   * them. A live list that has lost them since can stay until then. One that ends is taken off at once: each wave asks for
   * another step while a list is here, and a step passes over what has ended, so the form would never settle. No
   * `WorkList`, because no reader takes an entry: each wave reads all of them again.
   */
  readonly overlongLists: Set<number>;
  /**
   * Every occurrence of a row that ended in this operation (`retireItem`). Its number stays taken until the commit. Each
   * list of work asks here before it gives an entry out. Whoever acts on a copy of an entry, a formula's request among
   * them, asks at that moment itself.
   */
  readonly endedOccurrences: Set<number>;
  /** Presentation rules to decide once the values have settled. */
  readonly flagQueue: WorkList;
  /** Containers read by some expression whose output is out of date. */
  readonly publishQueue: WorkList;
  /**
   * Per container of `publishQueue`, the children whose places in its output may have changed since it was published, or
   * the container itself where it has to be built in full (`queueOutput`). Looked up by container, whose turn asks whether
   * it has ended; a publication empties it.
   */
  readonly changedPlaces: Map<number, Set<number>>;
  /** Position cells whose target or resolution changed. */
  readonly cellQueue: WorkList;
  /**
   * Containers and position cells that got their first reader since the last publication, a child before its container. A row
   * made inside a layout step reads them in the snapshot at once and takes them off (`addRow`); a publication reaches the
   * others.
   */
  readonly newlyReadContainers: WorkList;
  /** Fields whose activity the next layout step decides. */
  readonly layoutQueue: WorkList;
  /**
   * Fields past the depth limit that appeared below a value read whole, such as a null, and leave with the next step
   * (`exceedsDepth`). The input ends when one of them is found to stay once the fields of a step have their values.
   */
  readonly deepFields: WorkList;
  /**
   * How many levels a recursion has gone on without a value of the input, by the root of each instance it made there
   * (`countGrowth`). Looked up by the instances around a new one, so an ended one is not asked for.
   */
  readonly grownLevels: Map<number, number>;
  /** The occurrences of the instances at the second level and below. */
  grownCount: number;
  /** Selections decided in the open layout step, applied after every condition of it. */
  readonly selectedFacts: WorkMap<SelectedFacts>;
  /** Fields that appear or start over, whose value the open layout step still has to supply. */
  readonly enteringFields: WorkList;
  /**
   * The fields of a row that moved into another template, by their occurrence in the new row, with what their rules observed.
   * Those that the first layout step shows continue there; the others leave the list with that step.
   */
  readonly carriedMemories: Map<number, RuleMemory>;
  /**
   * The address slot that each field of such a row had in its former row, by the one it has now. It stays until the outcome is
   * told, whether the field shows at once or in a later step: the outcome compares the form before the input with the one after it.
   */
  readonly formerSlots: Map<number, number>;
  /** Values written to addresses that are not live, by address slot, until the next layout step ends. */
  readonly parkedValues: Map<number, ParkedValue>;
  /**
   * The objects of the open wave that have no part in what stood at their address (`Proposal.fresh`), kept for the fields that
   * appear in its layout step, whose values were parked; undefined once the step has ended.
   */
  freshObjects: WeakSet<object> | undefined;
  /**
   * Containers that do not go on with what stood at their address and that have a place which did not show then, each with
   * what a rule gave it, combined with what is protected in it. What such a place kept ends, but only after the layout step:
   * one that appears in it still takes what it kept (`settleCuts`).
   */
  readonly cutContainers: WorkMap<unknown>;
  /**
   * Those of `cutContainers` that a list given anew cuts, itself or one around it: what appears inside them does not go on either.
   * Looked up by the containers around a field that shows, so an ended one is not asked for.
   */
  readonly listCutContainers: Set<number>;
  /** Hidden fields that a wave wrote in an object it made. After the step each keeps what was written, if still hidden. */
  readonly severedFields: WorkList;
  /**
   * Objects and lists stored whole although a condition decides which declarations offer what lies below them, divided
   * once the layout of the step is decided (`divideLoaded`).
   */
  readonly loadedContainers: WorkList;
  /**
   * Rows, and a part loaded alone, that got a value and that only a condition declares: given to the container around them where the
   * layout of the step offers no field (`holdOwnPlace`).
   */
  readonly rows: WorkList;
  /**
   * What the conditions of the first step read through the declarations of its place. A row the input added or moved
   * comes with the row that stood there, undefined past the previous length. A row that starts over in its place and an
   * object the input brought where none was come with themselves.
   */
  readonly arrivals: WorkMap<number | undefined>;
  /** What the snapshot showed where the first layout of the input covers it, by occurrence. It is put back for a row that has ended as well. */
  readonly coveredEntries: Map<number, CoveredEntry>;
  /** The row the input inserted without a value, which may start as an empty container. */
  insertedItem: number | undefined;
  /**
   * Address slots of the names whose place a list closed as they began to apply in this input. They have had their entrance, although
   * no field of them shows while the value is a list, so one that shows later in the input takes no default.
   */
  readonly closedNames: Set<number>;
  /**
   * The same for rows, as the length of the list that stood at an address before any field did, by the occurrence that would show it.
   * That value ends as the field appears, which then shows names, so the rows come only with a list that a rule gives.
   */
  readonly closedRows: Map<number, number>;
  /** Defaults that a field could not read as it appeared, by field. They are not stored, and the outcome reports them. */
  readonly refusedDefaults: Map<number, unknown>;
  /** The object or list a field appeared with, by address slot. Its keys and rows without a field are protected. */
  readonly heldRecords: Map<number, object>;
  /** The rules and conditions that changed in the last wave, which a failed input reports, whether or not their row has ended since. One can be listed twice. */
  readonly restlessRules: number[];
  /** The fields whose handler ran in the last wave, reported likewise. */
  readonly restlessHandlers: number[];
  /** Whether two objects that conditions and formulas read agree, kept so many readers of them compare once. */
  comparedPairs: ComparedPairs | undefined;
  /** Waves of an input that went past the wave limit; 0 for any other. */
  waves: number;
  /** The limit that ended the settlement; undefined while none did. */
  exceededLimit: 'waveLimit' | 'structureLimit' | undefined;
}

/** What the first layout of an input covers at an occurrence of the snapshot. */
export interface CoveredEntry {
  /** Whether it was live. */
  readonly isLive: boolean;
  /** The value it had. */
  readonly solved: unknown;
  /** The value an array had there itself (`OccurrenceTable.ownRows`). */
  readonly ownRow: unknown;
  /** Its source. */
  readonly source: unknown;
}
