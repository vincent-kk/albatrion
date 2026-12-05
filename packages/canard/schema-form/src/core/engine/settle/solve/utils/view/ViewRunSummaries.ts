import type { FieldReading } from '../../../types/solvedState';
import type { PreorderContributors } from '../projection/candidate/rows/PreorderContributors';
import type { CheckpointReadings } from './CheckpointReadings';
import type { FlagOccurrence } from './FlagOccurrence';
import type { ViewRunSegment } from './ViewRunSegment';
import type { FlagReaderIndex } from './FlagReaderIndex';
import type { createViewContributors } from './utils/createViewContributors';

/** A branch whose children contributed distinct live positions without transient effects. */
interface BranchRun {
  readonly segments: readonly ViewRunSegment[];
  readonly canAllocate: boolean;
  readonly arrayLength: number | undefined;
}

/** Retain run summaries only for the version to which their coordinates belong. */
export class ViewRunSummaries {
  private static readonly __versions__ = new WeakMap<CheckpointReadings, ViewRunSummaries>();
  private static readonly __branches__ = new WeakMap<FieldReading, BranchRun>();

  /**
   * Begin the next version with the selected predecessor's branch witnesses.
   * @param attachments - Ordered attachment contributions with selected per-prefix counts
   * @param flagReaders - Reverse dependencies for this exact selected version
   * @param flags - Presentation attempts in occurrence order
   * @param loadAtEntry - Whether load type collection began at the first occurrence
   * @returns An editor over the predecessor's summaries
   */
  constructor(
    readonly attachments: ReturnType<typeof createViewContributors>['attachments'],
    readonly flagReaders: FlagReaderIndex,
    readonly flags: PreorderContributors<FlagOccurrence>,
    readonly loadAtEntry: boolean,
  ) {}

  /**
   * Resolve the witness for the selected reading version.
   * @param fields - Exact reading map of the selected version
   * @returns The summaries produced while publishing those coordinates
   */
  static get(fields: CheckpointReadings): ViewRunSummaries | undefined {
    return this.__versions__.get(fields);
  }

  /**
   * Record a branch completed through ordinary visits and borrowed gaps.
   * @param reading - Current published owner of the branch
   * @param branch - Closed certificate, or absence when any child was ineligible
   * @returns Nothing. The current version now owns its witness.
   */
  static write(reading: FieldReading, branch: BranchRun): void {
    this.__branches__.set(reading, branch);
  }

  /**
   * Read a certificate from the selected predecessor.
   * @param reading - Previous selected reading of the same occurrence
   * @returns The earlier closed child coordinates, when certified
   */
  static before(reading: FieldReading | undefined): BranchRun | undefined {
    return reading && this.__branches__.get(reading);
  }

  /**
   * Register the completed witnesses under exactly their reading version.
   * @param fields - Reading map published by this traversal
   * @returns Nothing. Future solves can reuse only the selected reading version.
   */
  finish(fields: CheckpointReadings): void {
    ViewRunSummaries.__versions__.set(fields, this);
  }
}
