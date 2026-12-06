import type { FieldPath } from './address';
import type { SolvedBaseline } from './solvedState';
import type { SourceExtent } from './sourceExtent';
import type { FieldSource } from './sourceState';

/** Source install capability limited to the current editing transaction. */
export interface SourceEditor extends ReadonlyMap<string, FieldSource> {
  /**
   * Stage one raw source replacement or removal.
   * @param slot - Unique storage binding
   * @param source - Complete raw record or tombstone
   * @param extent - What the edit changed under the source (rule F1); omitted, the whole subtree
   */
  set(slot: string, source: FieldSource | undefined, extent?: SourceExtent): void;
}

/** The extent of source installation authorized by one write. */
export interface SourceInstall {
  /** Source records of the working step. */
  readonly sources: SourceEditor;
  /** Installation before any write in this step, if applying step writes. */
  readonly stepStartSources?: ReadonlyMap<string, FieldSource>;
  /** Addressable bindings of the step, including diagnostic readings after a failed solve. */
  readonly baseline: SolvedBaseline;
  /** Replacement can clear omitted live named children. */
  readonly mode: 'replace' | 'merge' | 'fill';
  /** True when a load explicitly starts a new source scope. */
  readonly resetsScope?: boolean;
  /** Commit edits descendant policy separately for each departing field. */
  readonly isDeparture?: boolean;
  /** Observe each source installation, including the recursive constituents of a whole write. */
  readonly recordSourceWrite?: (path: FieldPath) => void;
  /** Stamp a newly supplied raw binding with the allocating write. */
  readonly recordAllocation?: (slot: string) => void;
  /** Stamp positions implied by a descendant write extending an array. */
  readonly recordArrayGap?: (
    parent: string,
    start: number,
    end: number,
  ) => void;
  /**
   * Whether an earlier same-step write supplied this source.
   * @param source - Candidate whose address is in the write scope
   * @param includeDescendants - Whether a supplied descendant also counts
   */
  readonly wasSuppliedInStep?: (
    source: FieldSource,
    includeDescendants?: boolean,
  ) => boolean;
}
