const switches: Readonly<Record<string, readonly [string, string]>> = {
  'core/engine/settle/solve/utils/graph/settleEquations.ts': [
    '  const beforePages = beforeFields instanceof CheckpointReadings',
    '  const beforePages = undefined && beforeFields instanceof CheckpointReadings',
  ],
  'core/engine/settle/solve/utils/view/collectSolvedView.ts': [
    '  const canBorrow = !!previousRuns && collectsAdvances;',
    '  const canBorrow = false && !!previousRuns && collectsAdvances;',
  ],
};

/**
 * Use the two no-borrow switches proved by defaultReplaySelectedIds.test.ts.
 * @param code - The module source
 * @param path - Its package-relative path
 * @returns The same module with borrowing disabled at its designated anchor
 */
export function switchBorrowingOff(code: string, path: string): string {
  const pair = switches[path];
  if (!pair) return code;
  const [before, after] = pair;
  if (code.split(before).length !== 2) throw new Error('Missing borrow switch anchor in ' + path);
  return code.replace(before, after);
}
