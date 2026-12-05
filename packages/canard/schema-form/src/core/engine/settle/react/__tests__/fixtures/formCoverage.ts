import type { Solved } from '../../../../__tests__/step-reference/solve';

/** One observed feature counted once for each form. */
export type Feature =
  | 'nested defaults'
  | 'defaults opening a condition'
  | 'defaults under load protection'
  | 'array positions'
  | 'item kinds'
  | 'conditional handler attachment'
  | 'overlapping entries'
  | 'throwing handlers'
  | 'virtual group handlers'
  | 'undefined entries';

/** Witness captured just before a default is applied and solved again. */
interface PendingDefault {
  /** Operation-local marks, shared only by calls in this settlement. */
  readonly marks: ReadonlySet<number>;
  /** Slot whose default the interpreter is about to spend. */
  readonly slot: number;
  /** Completed solve from before this default. */
  readonly solved: Solved;
}

/** Coverage collected by the two instrumented reference reaction boundaries. */
export const formCoverage: {
  /** Features exercised by the currently running form. */
  readonly features: Set<Feature>;
  /** Most recent prospective default, or absent at the start of a form. */
  pending?: PendingDefault;
} = { features: new Set() };
