// Frozen from 5d8267fd8 for the independent Solve oracle.
/** One layout's exact reader incidences, keyed by the fact they consume. */
export interface EquationReadIndex {
  /** Published reads by canonical address. */
  readonly published: Map<string, number[]>;
  /** Exact raw readers by address, kept apart from published readers. */
  readonly raw: Map<string, number[]>;
  /** Hosts whose readings include the stored subtree. */
  readonly stored: Map<string, number[]>;
  /** Derived occurrences that consume an enclosing proposal or selection. */
  readonly inherited: Map<string, number[]>;
  /** Loaded formula readers that a different default can enable or defer. */
  readonly defaults: Map<string, number[]>;
  /** Formula readers whose initial value can be protected by type selection. */
  readonly initial: Map<string, number[]>;
  /** Gate readers by the deepest strict common ancestor of their targets. */
  readonly strategy: Map<string, number[]>;
  /** Gate readers of an admission prerequisite, by the prerequisite's key. */
  readonly admission: Map<string, number[]>;
  /** Readers of a trimmed host's positions in ascending position order. */
  readonly suffixes: Map<string, PositionedReader[]>;
  /** Address order for the contiguous runs of published descendant reads. */
  readonly publishedPointers: string[];
  /** Address order for exact raw readers below a writer's target. */
  readonly rawPointers: string[];
  /** Address order for derived readers that consume an ancestor's effect. */
  readonly inheritedPointers: string[];
  /** Address order for derived readers protected by a loaded ancestor. */
  readonly initialPointers: string[];
  /** Address order for contained gate readers of an ancestor strategy. */
  readonly strategyPointers: string[];
}

/** A published read masked by an array's trailing range. */
interface PositionedReader {
  /** Inclusive slot offset of the read, including reads below the slot. */
  readonly position: number;
  /** Ordinal of the bound read's occurrence. */
  readonly reader: number;
}
