import { FormWarningCode } from '../../../../../../errors';
import type { FieldNodeRecord, Publication } from '../../../../record';
import { indexFieldNodeWarning } from '../../../../record';
import type { FieldReading } from '../../../types/solvedState';

/**
 * Warn the author, once per form runtime, field and `oneOf`, that more than one gated branch is active.
 * @param context - Public records the completed member changed
 * @param readings - Published reading of each live record, carrying the active gated branches of the solution
 */
export function reportActiveGatedBranches<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  readings: ReadonlyMap<Self, FieldReading>,
): void {
  const runtime = context.root.runtime;
  if (!runtime.errorReporter?.hasConsumer()) return;
  const code = FormWarningCode.MultipleGatedBranchesActive;
  for (const node of context.changedNodes) {
    const groups = readings.get(node)?.activeGatedBranches;
    if (!groups || node.isDetached) continue;
    for (const { schemaPath, branches } of groups) {
      const key = JSON.stringify([code, node.path, schemaPath]);
      if (runtime.warningKeys?.has(key)) continue;
      (runtime.warningKeys ??= new Set()).add(key);
      const record = {
        level: 'warning',
        code,
        path: node.path,
        schemaPath,
        message: 'Multiple gated oneOf branches are active at ' + schemaPath,
        details: { branches: [...branches] },
      } as const;
      indexFieldNodeWarning(runtime, key, node.path, record);
      runtime.chainOccurrences?.push({ kind: 'record', record });
    }
  }
}
