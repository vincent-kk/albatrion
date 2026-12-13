import type { MemberReport, Result } from './types';

/**
 * Emit the diagnostics of one member in its public delivery order.
 * @param result - Completed write, load, reset or context operation.
 * @returns Operation warnings, surviving declaration failures and the settlement error.
 */
export function memberReports(result: Result): MemberReport[] {
  const reports: MemberReport[] = [];
  for (const warning of result.warnings ?? [])
    reports.push({ kind: 'warning', warning });
  for (const failure of result.failures ?? [])
    reports.push({ kind: 'declaration', failure });
  if (result.error) reports.push({ kind: 'settlement', error: result.error });
  return reports;
}
