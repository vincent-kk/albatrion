/** Lifetime number used by the archived replay observation. */
type InstanceId = number;

/** The latest successful evaluation of an occurrence at a canonical prefix. */
interface GateSuccess {
  /** Ordered bindings and readings presented to the condition. */
  readonly facts: readonly unknown[];
  /** The successful decision installed into the fresh layout. */
  readonly outcome: unknown;
}

/** Test-only gate proofs for an isolated replay of the general algorithm. */
export const gateCallOracle: {
  /** Successful results for the mount being traced, absent in the unmodified general arm. */
  results?: Map<string, GateSuccess>;
  /** Occurrences encountered by this fresh layout. */
  present?: Set<string>;
  /** Lifetimes selected by the immediately preceding frozen Solve. */
  births?: ReadonlyMap<string, InstanceId>;
} = {};
