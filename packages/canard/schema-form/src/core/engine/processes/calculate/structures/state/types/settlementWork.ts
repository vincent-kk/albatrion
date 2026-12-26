import type { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { SelectedFacts } from '../../graph/types/selection';
import type { Arrival } from './arrival';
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
   * Containers holding null whose new selection starts or stops accepting it. The layout step that applies the selection
   * still shows their children by what null was before, and the next one follows the new reading.
   */
  readonly turnedNulls: Set<number>;
  /**
   * Containers that have more below them than the conditions of the open layout step could read, with the number of
   * positions those read. A list admits the rows before it. A named field has the position -1, so an object with that
   * extent admits none. The next step admits the others.
   */
  readonly readExtents: Map<number, number>;
  /** Presentation rules to decide once the values have settled. */
  readonly flagQueue: Set<number>;
  /** Containers read by some expression whose output is out of date. */
  readonly publishQueue: Set<number>;
  /** Position cells whose target or resolution changed. */
  readonly cellQueue: Set<number>;
  /** Fields whose activity the next layout step decides. */
  readonly layoutQueue: Set<number>;
  /** Selections decided in the open layout step, applied after every condition of it. */
  readonly selected: Map<number, SelectedFacts>;
  /** What the conditions and selections that change in the open layout step had decided before it. */
  readonly former: Map<number, unknown>;
  /** Fields that appear or start over, whose value the open layout step still has to supply. */
  readonly entering: Set<number>;
  /** Address slots of a row that moved into another template: its fields continue there. */
  readonly carried: Set<number>;
  /** Values written to addresses that are not live, by address slot, until the next layout step ends. */
  readonly parked: Map<number, ParkedValue>;
  /** Objects stored with portions of names that only a condition declares, divided once the layout of the step is decided. */
  readonly loaded: number[];
  /** Objects written where none was, by the occurrence that declares their names, divided once the layout of the step is decided. */
  readonly received: Set<number>;
  /** Arrays written as a whole since the last layout step. Every row of theirs is a new one, which nothing had declared. */
  readonly replaced: Set<number>;
  /** Rows that got a value and that only a condition declares, given to their array where the layout of the step offers no field. */
  readonly rows: Set<number>;
  /** The rows the input added or moved, whose conditions are first read through the declarations of their position. */
  readonly arrivals: Map<number, Arrival>;
  /** What the rows that end while others move or enter showed: liveness by field, facts by selection, decisions by condition. */
  readonly retired: Map<number, unknown>;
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
  /** Whether a field left with an observation since the last wave; the next wave then still changes something. */
  hasForgotten: boolean;
  /** Whether two objects that conditions and formulas read agree, kept so many readers of them compare once. */
  compared: ComparedPairs | undefined;
  /** Waves of an input that went past the wave limit; 0 for any other. */
  waves: number;
  /** The limit that ended the settlement; undefined while none did. */
  exceeded: 'waveLimit' | 'structureLimit' | undefined;
}
