import {
  DIAGNOSTICS_STATUS_DEGRADED,
} from '@/schema-form/constants/diagnostics';

import {
  DIAGNOSTICS_STATUS_STABLE,
} from '@/schema-form/core/constants/diagnostics';

import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';

/**
 * Set the root diagnostics from the completed standalone operation or outer batch.
 * @param edge - Completed publication whose first surviving failure supplies the cause.
 */
export function publishOperationDiagnostics<Self extends FieldNodeRecord<Self>>(
  edge: Publication<Self>,
): void {
  const { runtime } = edge.root;
  runtime.deliveredDiagnostics ??= runtime.diagnostics;
  if (edge.cause !== undefined) {
    runtime.diagnostics = {
      status: DIAGNOSTICS_STATUS_DEGRADED,
      cause: edge.cause,
      exceededBudget: edge.exceededBudget,
      ...(edge.iterations !== undefined && { iterations: edge.iterations }),
      commit: runtime.commitNumber,
    };
  } else if (runtime.diagnostics.status === DIAGNOSTICS_STATUS_DEGRADED) {
    runtime.diagnostics = { status: DIAGNOSTICS_STATUS_STABLE };
  }
}
