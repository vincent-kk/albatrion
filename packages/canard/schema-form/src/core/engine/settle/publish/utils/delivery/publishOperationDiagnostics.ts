import type { FieldNodeRecord, Publication } from '../../../../record';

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
      status: 'degraded',
      cause: edge.cause,
      exceededBudget: edge.exceededBudget,
      ...(edge.iterations !== undefined && { iterations: edge.iterations }),
      commit: runtime.commitNumber,
    };
  } else if (runtime.diagnostics.status === 'degraded') {
    runtime.diagnostics = { status: 'stable' };
  }
}
