import {
  FORM_ERROR_LEVEL_ERROR,
  FORM_ERROR_ORIGIN_VALIDATE,
} from '@/schema-form/constants/formError';

import { SchemaFormError } from '../../../../../../errors';
import type { FieldNodeRuntime } from '../../../../structures/record';
import { flushFieldNodeSettings } from '../chain/flushFieldNodeSettings';
import { readFormErrorCode } from './readFormErrorCode';
import { reportOwnerlessFailure } from './reportOwnerlessFailure';

/**
 * Expose an asynchronous validator or result-listener failure once to each surface.
 * @param runtime - Tree whose reporter receives the structured occurrence.
 * @param failure - Original structured validation or delivery failure.
 * @returns Nothing; the sink owns the uncaught asynchronous surface.
 */
export const reportValidationFailure = (
  runtime: Pick<
    FieldNodeRuntime<unknown>,
    | 'errorReporter'
    | 'isReportingErrors'
    | 'applyPendingSettings'
    | 'entryDepth'
    | 'chainRoot'
    | 'isFlushingQueuedEvents'
  >,
  failure: unknown,
): void => {
  if (runtime.errorReporter?.hasConsumer()) {
    const wasReporting = runtime.isReportingErrors;
    runtime.isReportingErrors = true;
    try {
      runtime.errorReporter.report({
        level: FORM_ERROR_LEVEL_ERROR,
        code: readFormErrorCode(failure),
        message: failure instanceof Error ? failure.message : String(failure),
        ...(failure instanceof SchemaFormError
          ? { details: failure.details }
          : {}),
        error: failure,
        origin: FORM_ERROR_ORIGIN_VALIDATE,
      });
    } catch (reporterFailure) {
      reportOwnerlessFailure(reporterFailure);
    } finally {
      runtime.isReportingErrors = wasReporting;
    }
  }
  try {
    reportOwnerlessFailure(failure);
  } finally {
    flushFieldNodeSettings(runtime);
  }
};
