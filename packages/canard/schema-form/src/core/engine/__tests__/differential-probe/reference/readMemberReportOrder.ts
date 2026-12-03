import type { MemberReport } from '../../step-reference/types';
import { normalizeBudgetMembers } from '../comparison/normalizeBudgetMembers';

/**
 * Normalize one reference member's reports without grouping or sorting.
 * @param reports - Warnings and failures emitted by the step observer for one member
 * @returns Comparable reports in the reference's emission order
 */
export function readMemberReportOrder(reports: readonly MemberReport[]) {
  return reports.map((report) => {
    if (report.kind === 'warning') return { kind: report.warning, members: [] };
    if (report.kind === 'settlement')
      return {
        kind: 'budget',
        members: normalizeBudgetMembers(report.error.members),
      };
    const { failure } = report;
    return {
      kind: 'code' in failure ? failure.code : 'declaration',
      members: [{ path: failure.path, schemaPath: failure.schemaPath }],
    };
  });
}
