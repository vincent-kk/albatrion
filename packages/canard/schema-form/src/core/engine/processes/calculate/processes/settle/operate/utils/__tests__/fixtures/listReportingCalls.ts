/** Collects what an input over a limit reports, before the form is restored. */
export const REPORT = 'collectDiscardedReports';
/** Reads the address such an input was given to, right before the report. */
const ADDRESS = 'readSegments';

/**
 * List the calls between the limit an input exceeded and the return of the form to what it was. Such an input makes too
 * many calls to stop it at each.
 * @param calls - The names of the functions an input calls, in order, up to where it is undone.
 * @returns The places of the calls; none for an input that settles.
 */
export function listReportingCalls(calls: readonly string[]): number[] {
  const report = calls.lastIndexOf(REPORT);
  if (report < 0) return [];
  const address = calls.lastIndexOf(ADDRESS, report);
  return [...calls.keys()].filter((at) => at === address || at >= report);
}
