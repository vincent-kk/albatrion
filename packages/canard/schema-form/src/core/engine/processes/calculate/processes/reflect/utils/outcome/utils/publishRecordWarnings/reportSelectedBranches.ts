import { FormWarningCode } from '@/schema-form/errors';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import { indexFieldNodeWarning } from '../../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../../structures/record';
import type { Reading } from '../../../../../../structures/contract/types/calculator';

/**
 * Report each multiple-active oneOf once for this live record path and authored group.
 * @param node - The record whose reading was installed.
 * @param groups - Its multiple-active selection groups.
 * @param delivery - The publication delivering the warning.
 */
export function reportSelectedBranches<Self extends FieldNodeRecord<Self>>(node: Self, groups: NonNullable<Reading['activeGatedBranches']>, delivery: Publication<Self>): void {
  const runtime = delivery.root.runtime;
  if (node.isDetached || !runtime.errorReporter?.hasConsumer()) return;
  const code = FormWarningCode.MultipleGatedBranchesActive;
  const keys = runtime.warningKeys ??= new Set();
  for (const { schemaPath, branches } of groups) {
    const key = JSON.stringify([code, node.path, schemaPath]);
    if (keys.has(key)) continue;
    keys.add(key);
    const record = {
      level: FORM_ERROR_LEVEL_WARNING, code, path: node.path, schemaPath,
      message: 'Multiple gated oneOf branches are active at ' + schemaPath,
      details: { branches },
    } as const;
    indexFieldNodeWarning(runtime, key, node.path, record);
    runtime.chainOccurrences?.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
  }
}
