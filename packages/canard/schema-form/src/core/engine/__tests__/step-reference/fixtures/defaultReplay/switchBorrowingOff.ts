/**
 * Borrowing off: the candidate never receives the predecessor's pages, and the view borrows no interval of the
 * previous runs. Each anchor is replaced exactly once.
 */
const borrowSwitches: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  'core/engine/settle/solve/utils/graph/settleEquations.ts': [[
    '  const beforePages = beforeFields instanceof CheckpointReadings',
    '  const beforePages = undefined && beforeFields instanceof CheckpointReadings']],
  'core/engine/settle/solve/utils/view/collectSolvedView.ts': [
    ['  const canBorrow = !!previousRuns && collectsAdvances;', '  const canBorrow = false && !!previousRuns && collectsAdvances;'],
  ],
};

/**
 * Turn every borrow switch off in one bundled file.
 * @param code - The file's source
 * @param path - The file's path in the bundle
 * @returns The source with its switches off; throws on a missing anchor
 */
export function switchBorrowingOff(code: string, path: string): string {
  return (borrowSwitches[path] ?? []).reduce((next, [from, to]) => {
    if (next.split(from).length !== 2) throw new Error(`Missing borrow switch anchor in ${path}`);
    return next.replace(from, to);
  }, code);
}
