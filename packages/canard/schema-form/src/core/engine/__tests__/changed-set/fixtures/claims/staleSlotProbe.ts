import type { InstanceId } from '../../../../settle/types/address';

/** One (slot, lifetime) pair where the preceding bindings answer a lifetime whose held reading sits at another slot. */
export interface StaleAnswer {
  /** The slot asked. */
  readonly slot: string;
  /** The lifetime the preceding bindings answer there. */
  readonly instance: InstanceId;
  /** The slot of that lifetime's held reading. */
  readonly heldSlot: string | undefined;
  /** Whether a reached occurrence of this Solve sits at the slot. */
  readonly isReached: boolean;
  /** Whether this pass published the lifetime (its present place was reached). */
  readonly isPublished: boolean;
}

/**
 * How the preceding bindings answered each slot asked: from a provisional entry, from the row of the
 * slot's head whose reading is the held reading itself or another reading object, nothing because
 * that layout authored no head at the slot, nothing because the head's rows carry no published
 * reading, or through bindings of another kind.
 */
export interface AnswerPaths {
  provisional: number;
  rowHeldReading: number;
  rowOtherReading: number;
  noHead: number;
  headUnpublished: number;
  other: number;
}

/** What one call of the product close saw, read before it ran. */
export interface StaleSlotClose {
  /** Whether anything was held (the no-hold disjunct asks the whole opened directory instead). */
  readonly hasHold: boolean;
  /** Every stale answer over the slots of the held readings, of the reached occurrences and of the input sources. */
  readonly stale: StaleAnswer[];
  /** Slots asked where the bindings answer a held lifetime live in the opened directory, stale or not. */
  readonly answered: number;
  /** The path every slot's answer took; absent when nothing is held. */
  readonly paths: AnswerPaths | undefined;
  /** Lifetimes the close asked, did not see published and found in the opened order: the departures. */
  readonly departed: InstanceId[];
}

/** Switches of the stale-slot probe of one test worker; the close wrapper writes `closes` while it is set. */
export const staleSlotProbe: {
  /** Closes of the view call now running, in call order. */
  closes?: StaleSlotClose[];
  /** Slots of the running Solve's input sources, added to the slots asked. */
  inputSlots?: readonly string[];
} = {};
