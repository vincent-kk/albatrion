import type { Equation } from '../../../types/equation';

/** Invocation counts and the first divergence in one test history. */
export const graphObservation: {
  /** Number of Solve entries. */
  solves: number;
  /** Number of Solves that reached a second layout. */
  discoveryRestarts: number;
  /** Optional inspection on a witness whose addresses correspond to reference declarations. */
  inspect?: (
    equations: readonly Equation[],
    edges: readonly number[][],
  ) => void;
  /** Number of discovered layouts with compared edges. */
  layouts: number;
  /** Number of layouts whose graph contains a self-edge. */
  selfEdges: number;
  /** Number of layouts with distinct positions of the same declaration. */
  repeatedBindings: number;
  /** First failed differential assertion, even across observed operation exits. */
  failure?: unknown;
} = {
  solves: 0,
  discoveryRestarts: 0,
  layouts: 0,
  selfEdges: 0,
  repeatedBindings: 0,
};
