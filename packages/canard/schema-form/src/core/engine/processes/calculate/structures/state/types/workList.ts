import type { State } from './state';

/**
 * Occurrences a step of the settlement has to handle, each once, in the order they were added. A row can end while it
 * waits here. Handled then, it would end twice, or a rule of it would run on values that are gone. So a list has no
 * iterator: it hands its entries to a function of the step, and asks at the turn of each whether it has ended
 * (`SettlementWork.endedOccurrences`).
 */
export interface WorkList {
  /** How many entries wait, those that have ended included. */
  readonly size: number;
  /** Add an occurrence at the end; one that waits already keeps its place. */
  add(id: number): void;
  /** Tell whether an occurrence waits. */
  has(id: number): boolean;
  /** Take an occurrence off; true when it waited. */
  delete(id: number): boolean;
  /** Take every entry off. */
  clear(): void;
  /**
   * Take the entries that match off one by one and handle each at its turn. One that has ended is taken off and not
   * handled. An entry added meanwhile is handled as well.
   * @param state - The state, which knows what has ended.
   * @param handle - Handles one entry.
   * @param context - What `handle` needs beside the entry.
   * @param matches - Tells whether to take an entry; every one when left out. It only reads: it is asked of entries that
   *   have not ended, and an entry it ended itself would still be handled.
   */
  takeEach<Context>(
    state: State,
    handle: (state: State, id: number, context: Context) => void,
    context: Context,
    matches?: (id: number) => boolean,
  ): void;
  /**
   * Take every entry off and handle each at its turn, an outer one first. An entry added meanwhile waits for the next
   * call.
   * @param state - The state, which knows what has ended and how deep each entry lies.
   * @param handle - Handles one entry.
   * @param context - What `handle` needs beside the entry.
   */
  takeByDepth<Context>(
    state: State,
    handle: (state: State, id: number, context: Context) => void,
    context: Context,
  ): void;
  /**
   * Show each entry to a reader that comes before the step that handles them, and leave it in the list.
   * @param state - The state, which knows what has ended.
   * @param read - Reads one entry.
   * @param context - What `read` needs beside the entry.
   */
  showEach<Context>(
    state: State,
    read: (state: State, id: number, context: Context) => void,
    context: Context,
  ): void;
}

/**
 * A `WorkList` that holds a value with each occurrence. The value is given out by `takeEach` alone, so nobody reads one of
 * a row that has ended.
 */
export interface WorkMap<Value> {
  /** Tell whether an occurrence that has not ended waits, also with undefined. */
  holds(state: State, id: number): boolean;
  /** How many entries wait, those that have ended included. */
  readonly size: number;
  /** Add an occurrence at the end; one that waits already keeps its place and gets the value. */
  set(id: number, value: Value): void;
  /**
   * Let another occurrence wait with the value of one that is about to end, which is taken off.
   * @param from - The occurrence that ends; when it does not wait, nothing changes.
   * @param to - The occurrence that takes its place. One that waits already keeps its turn and gets the value.
   */
  move(from: number, to: number): void;
  /**
   * As `WorkList.takeEach`, for every entry with its value.
   * @param state - The state, which knows what has ended.
   * @param handle - Handles one entry.
   * @param context - What `handle` needs beside the entry.
   */
  takeEach<Context>(
    state: State,
    handle: (state: State, id: number, value: Value, context: Context) => void,
    context: Context,
  ): void;
}

/** A `WorkList` that hands its entries out by rank. */
export interface WorkHeap {
  /** How many entries wait, those that have ended included. */
  readonly size: number;
  /** Add an occurrence whose rank is known. */
  push(id: number): void;
  /**
   * As `WorkList.takeEach`, for every entry, the lowest rank first.
   * @param state - The state, which knows what has ended.
   * @param handle - Handles one entry.
   */
  takeEach(state: State, handle: (state: State, id: number) => void): void;
}
