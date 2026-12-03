import type { DerivedResult } from './derivedResult';

/** Registers and canonical input facts for one completed loop in a discovered layout. */
export interface CompletedLoop {
  /** Ordered members and each member's influencing edges, by occurrence key. */
  readonly topology: readonly unknown[];
  /** Facts consumed by the loop before any of its members runs. */
  readonly inputs: readonly unknown[];
  /** Registers aligned with the ordered member list. */
  readonly registers: readonly {
    /** Final direct or overlay decision when the member is a gate. */
    readonly decision?: boolean;
    /** Final proposal or hold when the member supplies the slot's formula. */
    readonly computed?: DerivedResult;
  }[];
}

/** Two adjacent layouts within one invocation of Solve. */
export interface LayoutLoops {
  /** Completed loops of the immediately preceding layout, empty at Solve entry. */
  readonly previous: readonly CompletedLoop[];
  /** Completed loops of this layout, populated in dependency order. */
  readonly completed: CompletedLoop[];
}
