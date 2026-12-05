import { FormWarningCode } from '@/schema-form/errors';
import type { PendingFormErrorRecord } from '@/schema-form/errors';

/**
 * Read independently recorded warnings in order, rejecting unclassified kinds.
 * @param reports - Ordered engine occurrences of a member or a completed chain.
 * @returns Warning codes and observable addresses.
 */
export function readEngineWarnings(reports: readonly PendingFormErrorRecord[]) {
  const warnings: { code: string; path?: string }[] = [];
  for (const { level, code, path } of reports) {
    if (level !== 'warning') continue;
    switch (code) {
      // The reference domain excludes non-JSON terminal values.
      case FormWarningCode.NonJsonWholeValue:
        break;
      // The detached reference warning carries only its kind.
      case FormWarningCode.DetachedNodeWrite:
        warnings.push({ code });
        break;
      case FormWarningCode.Misfit:
      case FormWarningCode.MultipleGatedBranchesActive:
      case FormWarningCode.WriteInInactiveResolver:
      case FormWarningCode.ResetRebuiltByReference:
      case FormWarningCode.ConditionalSchemaWithoutValidator:
      case FormWarningCode.ValidatorMissing:
        warnings.push({ code, path });
        break;
      default:
        throw Error('Unclassified engine warning: ' + code);
    }
  }
  return warnings;
}
