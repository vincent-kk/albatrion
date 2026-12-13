import { readSiteProbeState } from './readSiteProbeState';

/**
 * Wrap the kept Solve entry so the probe knows which evaluations happen inside a Solve, and closes
 * the pending forced answers of a Solve when it ends (recorded as `none`).
 * @param solve - The engine's `calculateSolution`
 * @returns A function with the same behavior that keeps the probe's Solve depth
 */
export function countKeptSolve<Arguments extends unknown[], Result>(
  solve: (...args: Arguments) => Result,
): (...args: Arguments) => Result {
  return (...args) => {
    const state = readSiteProbeState();
    state.depth++;
    state.solves++;
    try {
      return solve(...args);
    } finally {
      state.depth--;
      if (state.depth === 0) {
        for (const pending of state.pending) {
          const record = state.sites.get(pending)!.nextFalse;
          record.none = (record.none ?? 0) + 1;
        }
        state.pending = [];
      }
    }
  };
}
