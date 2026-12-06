import { buildDefaultReplay } from '../buildDefaultReplay';
import { createGeneratedCoverageProbe } from './createGeneratedCoverageProbe';
import { switchBorrowingOff } from './switchBorrowingOff';

/**
 * Build the warm oracles and the counting passes using the shared replay loader.
 * @param readings - Mutable counters reset before each probed replay
 * @returns Frozen, current, instrumented and borrowing-disabled replay entries
 */
export async function buildGeneratedReplayJudges(readings: { rebuilt: number; native: number; underLoad: number }) {
  const coverage = createGeneratedCoverageProbe(readings);
  const [frozen, current, measured, unborrowed] = await Promise.all([
    buildDefaultReplay('frozen'),
    buildDefaultReplay('current', undefined, true),
    // Eager observation is part of both compared passes, including the listener pass.
    buildDefaultReplay('current', { ...coverage, changesEngine: true }),
    buildDefaultReplay('current', {
      capture: coverage.capture,
      changesEngine: true,
      transform: (code, path) => coverage.transform(switchBorrowingOff(code, path), path),
    }),
  ]);
  return { frozen, current, measured, unborrowed };
}
