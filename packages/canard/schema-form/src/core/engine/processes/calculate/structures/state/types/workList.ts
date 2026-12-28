import type { State } from './state';

/**
 * Occurrences a step of the settlement has to handle, each once, in the order they were added. A row can end while it
 * waits here. Handled then, it would end twice, or a rule of it would run on values that are gone. So a list has no
 * iterator: it hands its entries to a function of the step, and asks at the turn of each whether it has ended
 * (`SettlementWork.ended`).
 */
export interface WorkList {
  /** How many entries wait, those that have ended included. */
  readonly size: number;
  /** Add an occurrence at the end; one that waits already keeps its place. */
  add(id: number): unknown;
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
   * @param matches - Tells whether to take an entry; every one when left out.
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

/** A `WorkList` that holds a value with each occurrence. */
export interface WorkMap<Value> {
  /** How many entries wait, those that have ended included. */
  readonly size: number;
  /** Add an occurrence at the end; one that waits already keeps its place and gets the value. */
  set(id: number, value: Value): unknown;
  /** Tell whether an occurrence waits. */
  has(id: number): boolean;
  /** Read the value of an occurrence; undefined when it does not wait. */
  get(id: number): Value | undefined;
  /** Take an occurrence off; true when it waited. */
  delete(id: number): boolean;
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
