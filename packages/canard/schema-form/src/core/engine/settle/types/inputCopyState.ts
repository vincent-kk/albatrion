import type { SolvedBaseline } from './solvedState';
import type { FieldSource } from './sourceState';

/** Slot bindings and the complete solution that a write uses for input recognition. */
export interface InputCopyState {
  /** Installed or staged sources at input addresses. */
  readonly sources: ReadonlyMap<string, FieldSource>;
  /** Starting solution shared by the writes of one step. */
  readonly baseline: SolvedBaseline;
}
