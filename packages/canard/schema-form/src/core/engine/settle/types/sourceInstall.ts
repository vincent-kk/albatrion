import type { FieldPath } from './address';
import type { SolvedBaseline } from './solvedState';
import type { FieldSource } from './sourceState';

/** Source install capability limited to the current editing transaction. */
export interface SourceEditor extends ReadonlyMap<string, FieldSource> {
  /**
   * Stage one raw source replacement or removal.
   * @param slot - Unique storage binding
   * @param source - Complete raw record or tombstone
   */
  set(slot: string, source: FieldSource | undefined): void;
}

/** The extent of source installation authorized by one write. */
export interface SourceInstall {
  /** Source records of the working step. */
  readonly sources: SourceEditor;
  /** Addressable bindings of the step, including diagnostic readings after a failed solve. */
  readonly baseline: SolvedBaseline;
  /** Replacement can clear omitted live named children. */
  readonly mode: 'replace' | 'merge' | 'fill';
  /** Install only the ancestor's own container portion. The addressed child is installed separately. */
  readonly ancestor?: {
    /** Installed extent and extras for an array ancestor. */
    readonly array?: NonNullable<FieldSource['array']>;
  };
  /** True when a load explicitly starts a new source scope. */
  readonly resetsScope?: boolean;
  /** Commit edits descendant policy separately for each departing field. */
  readonly isDeparture?: boolean;
  /** Observe each source installation, including the recursive constituents of a whole write. */
  readonly recordSourceWrite?: (path: FieldPath) => void;
  /** Earlier same-step writes supply provisional sources that an overlapping replacement supersedes. */
  readonly wasSuppliedInStep?: (source: FieldSource) => boolean;
}
