import {
  FormWarningCode,
  type PendingFormErrorRecord,
} from '@/schema-form/errors';

import {
  type FieldNodeRuntime,
  indexFieldNodeWarning,
} from '../../../../record';

/**
 * Enqueue one development diagnostic until its owning chain delivers reports.
 * @param runtime - Mount owning the current operation or the next delivery chain.
 * @param path - Destination of the refused or retained value.
 * @param innerPaths - Nested places that cannot be represented, or the refused input itself.
 */
export function queueWholeValueWarning<Self>(
  runtime: FieldNodeRuntime<Self>,
  path: string,
  innerPaths: string[] = [path],
): void {
  if (process.env.NODE_ENV === 'production') return;
  const code = FormWarningCode.NonJsonWholeValue;
  const record: PendingFormErrorRecord = {
    level: 'warning',
    code,
    path,
    message: `Whole value at ${path} contains non-JSON data`,
    details: { path, innerPaths },
  };
  if (runtime.chainOccurrences) {
    runtime.chainOccurrences.push({ kind: 'record', record });
    return;
  }
  const pending = runtime.pendingWarningRecords;
  let key = JSON.stringify([code, path]);
  for (let index = pending?.size ?? 0; pending?.has(key); index++)
    key = JSON.stringify([code, path, index]);
  indexFieldNodeWarning(runtime, key, path, record);
}
