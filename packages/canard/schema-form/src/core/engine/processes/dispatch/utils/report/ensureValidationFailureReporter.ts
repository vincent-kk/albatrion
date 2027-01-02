import type { FieldNodeRuntime } from '../../../../structures/record';
import { reportValidationFailure } from './reportValidationFailure';

/** Install the common automatic-validation failure surfaces once per runtime.
 * @param runtime - Load runtime whose reporter is owned by the write boundary.
 * @returns Nothing; subsequent automatic runs reuse the same callback. */
export const ensureValidationFailureReporter = (
  runtime: Pick<
    FieldNodeRuntime<unknown>,
    | 'reportValidationFailure'
    | 'errorReporter'
    | 'isReportingErrors'
    | 'applyPendingSettings'
    | 'entryDepth'
    | 'chainRoot'
    | 'isFlushingQueuedEvents'
  >,
): void => {
  runtime.reportValidationFailure ??= (failure) =>
    reportValidationFailure(runtime, failure);
};
