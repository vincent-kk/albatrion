import type { Computed, Contribution } from '../project';

/** Registers and the premises of one completed sweep on the preceding layout. */
export interface CompletedLoop {
  /** Each member's identity and incoming edges, in sweep order. */
  topology: readonly unknown[];
  /** Each member's canonical inputs in the same order. */
  inputs: readonly unknown[];
  /** A declaration failure survives this run and requires another eligible attempt. */
  needsRetry: boolean;
  /** Register values in that same order, with absence denoting no contribution. */
  registers: readonly {
    /** Gate contributions to the selected layout. */
    gates?: Contribution[];
    /** Computed value and the target that owns it. */
    computed?: { instance: number; result: Computed };
  }[];
}
