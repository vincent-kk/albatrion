import {
  FormWarningCode,
  type PendingFormErrorRecord,
} from '@/schema-form/errors';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import { indexFieldNodeWarning } from '../../../../../../structures/record';
import type { ChainRuntime, WarningRuntime } from '../../../../../../structures/record';

/**
 * Enqueue one development diagnostic until its owning chain delivers reports.
 * @param runtime - Mount owning the current operation or the next delivery chain.
 * @param path - Destination of the refused or retained value.
 * @param innerPaths - Nested places that cannot be represented, or the refused input itself.
 */
export function queueWholeValueWarning(
  runtime: WarningRuntime & Pick<ChainRuntime<unknown>, 'chainOccurrences'>,
  path: string,
  innerPaths: string[] = [path],
): void {
  if (process.env.NODE_ENV === 'production') return;
  const code = FormWarningCode.NonJsonWholeValue;
  const record: PendingFormErrorRecord = {
    level: FORM_ERROR_LEVEL_WARNING,
    code,
    path,
    message: `Whole value at ${path} contains non-JSON data`,
    details: { path, innerPaths },
  };
  if (runtime.chainOccurrences) {
    runtime.chainOccurrences.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
    return;
  }
  const pending = runtime.pendingWarningRecords;
  let key = JSON.stringify([code, path]);
  for (let index = pending?.size ?? 0; pending?.has(key); index++)
    key = JSON.stringify([code, path, index]);
  indexFieldNodeWarning(runtime, key, path, record);
}
