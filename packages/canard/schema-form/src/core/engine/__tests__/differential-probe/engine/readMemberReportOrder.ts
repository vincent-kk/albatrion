import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';
import type { PendingFormErrorRecord } from '@/schema-form/errors';

import { readDiagnostics } from './readDiagnostics';

/**
 * Normalize one engine member's ordered settlement reports.
 * @param reports - Delivered records, or queued records for a member of an open batch
 * @returns Comparable reports with position and multiplicity preserved
 */
export function readMemberReportOrder(
  reports: readonly PendingFormErrorRecord[],
) {
  return reports.flatMap((report) => {
    const { code, level } = report;
    // Public write and input boundary diagnostics are outside the calculation model.
    if (
      code === FormErrorCode.WriteInObserver ||
      code === FormWarningCode.WriteInInactiveResolver ||
      code === FormWarningCode.NonJsonWholeValue
    )
      return [];
    if (level === 'error') {
      // Shared-node conflicts are compared separately against the selected readings.
      if (code === FormErrorCode.SharedNodeConflict) return [];
      return readDiagnostics([report]);
    }
    if (code === FormWarningCode.DetachedNodeWrite)
      return [{ kind: 'detached-write', members: [] }];
    return [];
  });
}
