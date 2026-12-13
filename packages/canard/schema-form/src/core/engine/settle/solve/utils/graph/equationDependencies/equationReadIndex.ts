/** One layout's exact reader incidences, keyed by the fact they consume. */
export interface EquationReadIndex {
  /** Published reads by canonical address. */
  readonly published: ReaderBuckets;
  /** Exact raw readers by address, kept apart from published readers. */
  readonly raw: ReaderBuckets;
  /** Stored subtree readers by their host address. */
  readonly subtreeRaw: ReaderBuckets;
  /** Derived occurrences that consume an enclosing proposal or selection. */
  readonly inherited: ReaderBuckets;
  /** Loaded formula readers that a different default can enable or defer. */
  readonly defaults: ReaderBuckets;
  /** Formula readers whose initial value can be protected by type selection. */
  readonly initial: ReaderBuckets;
  /** Gate readers by the deepest strict common ancestor of their targets. */
  readonly strategy: ReaderBuckets;
  /** Gate readers of an admission prerequisite, by the prerequisite's key. */
  readonly admission: ReaderBuckets;
  /** Occurrences that consume the same installed context token. */
  readonly context: ReaderBuckets;
  /** Readers of a trimmed host's positions in ascending position order. */
  readonly suffixes: Map<string, PositionedReader[]>;
  /** Address order for the contiguous runs of published descendant reads. */
  publishedPointers: string[];
  /** Address order for exact raw readers below a writer's target. */
  rawPointers: string[];
  /** Address order for stored subtree readers below a changed scope. */
  subtreeRawPointers: string[];
  /** Address order for derived readers that consume an ancestor's effect. */
  inheritedPointers: string[];
  /** Address order for derived readers protected by a loaded ancestor. */
  initialPointers: string[];
  /** Address order for contained gate readers of an ancestor strategy. */
  strategyPointers: string[];
}

/** A published read masked by an array's trailing range. */
interface PositionedReader {
  /** Inclusive slot offset of the read, including reads below the slot. */
  readonly position: number;
  /** Ordinal of the bound read's occurrence. */
  readonly reader: number;
}
import type { ReaderBuckets } from './ReaderBuckets';
