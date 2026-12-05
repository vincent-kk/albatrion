import type { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import {
  FormErrorCode,
  SchemaFormError,
  isFormErrorCode,
} from '@/schema-form/errors';
import type { PendingFormErrorRecord } from '@/schema-form/errors';

/** Queued occurrence observed before delivery merges a batch's members. */
type Occurrence = NonNullable<
  ReturnType<typeof readFieldNodeRuntime>['chainOccurrences']
>[number];

/**
 * Read the diagnostic coordinates available before the outer batch delivers.
 * @param occurrence - One queued member report in occurrence order
 * @returns Record with the code and location used by the order comparison
 */
export function readQueuedReport(occurrence: Occurrence): PendingFormErrorRecord {
  if (occurrence.kind === 'record') return occurrence.record;
  const { error } = occurrence;
  const details = error instanceof SchemaFormError ? error.details : undefined;
  return {
    level: 'error',
    code:
      error instanceof SchemaFormError && isFormErrorCode(error.code)
        ? error.code
        : FormErrorCode.ListenerThrew,
    message: error instanceof Error ? error.message : String(error),
    path: typeof details?.path === 'string' ? details.path : undefined,
    schemaPath:
      typeof details?.schemaPath === 'string' ? details.schemaPath : undefined,
    details,
  };
}
