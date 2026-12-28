import type { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { SelectedFacts } from '../../graph/types/selection';
import type { ParkedValue } from './parkedValue';

/** The answers of each leaf comparison about two objects, by the object read now and the one read last. */
export type ComparedPairs = Map<
  (left: unknown, right: unknown) => boolean,
  WeakMap<object, WeakMap<object, boolean>>
>;

/**
 * The queues and notes of one settlement. A settled operation leaves every one of them empty, so the next operation uses
 * the same object; a failed one is given up with its object.
 */
export interface SettlementWork {
  /** Conditions and selections to decide in the next layout step, ordered by rank. */
  readonly heap: RankedIndexHeap;
  /** Formulas whose observation may differ at the next wave. */
  ruleQueue: number[];
  /** Fields whose handler may observe another value at the next wave. */
  readonly handlerQueue: Set<number>;
  /** Formulas to run in this operation even if they observe what they did, because they threw. */
  readonly retries: Set<number>;
  /**
   * How far the conditions of the open layout step could read below each container the step asked about, as the first
   * position out of reach (`readReach`). A list admits the rows before it. A named field has the position -1, so an object
   * with that extent admits none. The next step admits the others.
   */
  readonly reaches: Map<number, number>;
  /**
   * Every list with more rows than its value has (`items.length > members`), which a layout step chose; the next step ends
   * them. A live list that has lost them since can stay until then. One that ends is taken off at once: each wave asks for
   * another step while a list is here, and a step passes over what has ended, so the form would never settle.
   */
  readonly overlong: Set<number>;
  /**
   * Every occurrence of a row that ended in this operation (`retireItem`). Its number stays taken until the commit, so
   * whoever acts on an entry of a list, a formula's request among them, asks here and passes over what has ended since it
   * was listed. A list whose reader asks for liveness, or whose ended entries leave no trace, needs no question.
   */
  readonly ended: Set<number>;
  /** Presentation rules to decide once the values have settled. */
  readonly flagQueue: Set<number>;
  /** Containers read by some expression whose output is out of date. */
  readonly publishQueue: Set<number>;
  /** Position cells whose target or resolution changed. */
  readonly cellQueue: Set<number>;
  /**
   * Containers and position cells that got their first reader since the last publication, a child before its container. A row
   * made inside a layout step reads them in the snapshot at once and takes them off (`addRow`); a publication reaches the
   * others.
   */
  readonly newlyRead: number[];
  /** Fields whose activity the next layout step decides. */
  readonly layoutQueue: Set<number>;
  /** Selections decided in the open layout step, applied after every condition of it. */
  readonly selected: Map<number, SelectedFacts>;
  /** Fields that appear or start over, whose value the open layout step still has to supply. */
  readonly entering: Set<number>;
  /** Address slots of a row that moved into another template: its fields continue there. */
  readonly carried: Set<number>;
  /** Values written to addresses that are not live, by address slot, until the next layout step ends. */
  readonly parked: Map<number, ParkedValue>;
  /**
   * Objects and lists stored whole although a condition decides which declarations offer what lies below them, divided
   * once the layout of the step is decided (`divideLoaded`).
   */
  readonly loaded: Set<number>;
  /** Rows that got a value and that only a condition declares, given to their array where the layout of the step offers no field. */
  readonly rows: Set<number>;
  /**
   * What the conditions of the first step read through the declarations of its place. A row the input added or moved
   * comes with the row that stood there, undefined past the previous length. A row that starts over in its place and an
   * object the input brought where none was come with themselves.
   */
  readonly arrivals: Map<number, number | undefined>;
  /** What the snapshot showed where the first layout of the input covers it, by occurrence. */
  readonly coveredEntries: Map<number, CoveredEntry>;
  /** The row the input inserted without a value, which may start as an empty container. */
  insertedItem: number | undefined;
  /** Defaults that a field could not read as it appeared, by field. They are not stored, and the outcome reports them. */
  readonly refusedDefaults: Map<number, unknown>;
  /** Extra keys and values an appearing object brought, by address slot. */
  readonly heldRecords: Map<number, Readonly<Record<string, unknown>>>;
  /** Length each array was given by a write of the open wave, before protection; a later write of the wave past it is void. */
  readonly writtenExtents: Map<number, number>;
  /** The rules and conditions that changed in the last wave, which a failed input reports. One can be listed twice. */
  readonly restless: number[];
  /** The fields whose handler ran in the last wave, reported likewise. */
  readonly restlessHandlers: number[];
  /** Whether two objects that conditions and formulas read agree, kept so many readers of them compare once. */
  compared: ComparedPairs | undefined;
  /** Waves of an input that went past the wave limit; 0 for any other. */
  waves: number;
  /** The limit that ended the settlement; undefined while none did. */
  exceeded: 'waveLimit' | 'structureLimit' | undefined;
}

/** What the first layout of an input covers at an occurrence of the snapshot. */
export interface CoveredEntry {
  /** Whether it was live. */
  readonly live: boolean;
  /** The value it had. */
  readonly solved: unknown;
  /** The value an array had there itself (`OccurrenceTable.ownRows`). */
  readonly ownRow: unknown;
}
