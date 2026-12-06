import { coverageCapture } from '../intervalCoverage/coverageCapture';
import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { type BorrowCoverage, readBorrowCoverage } from './readBorrowCoverage';

/**
 * Measure an independent probe pass with counters reset before every scene.
 * @param replay - A coverage-instrumented replay runner
 * @param scene - The scene whose borrows are counted
 * @param readings - Probe counters owned by this test file
 * @returns The measured observations and replay output
 */
export function measureGeneratedReplay(
  replay: typeof runDefaultReplay,
  scene: ReplayScene,
  readings: { -readonly [Key in keyof Omit<BorrowCoverage, 'intervals'>]: number },
) {
  coverageCapture.reset();
  readings.rebuilt = readings.native = readings.underLoad = 0;
  const result = replay(scene);
  return { coverage: readBorrowCoverage(readings), result };
}
