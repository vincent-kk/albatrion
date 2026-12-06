import { coverageCapture } from '../intervalCoverage/coverageCapture';

/** The four measured uses of a borrow in one complete replay. */
export interface BorrowCoverage {
  readonly intervals: number;
  readonly underLoad: number;
  readonly rebuilt: number;
  readonly native: number;
}

/**
 * Read coverage for the most recent replay.
 * @param readings - Observations from the end of collection and from borrowed readings
 * @returns The interval geometry and observation counts
 */
export function readBorrowCoverage(readings: Omit<BorrowCoverage, 'intervals'>): BorrowCoverage {
  return {
    intervals: coverageCapture.result().reduce((sum, trace) => sum + trace.spans.length, 0),
    ...readings,
  };
}
