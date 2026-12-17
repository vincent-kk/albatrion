import { FORM_ERROR_ORIGIN_WRITE } from '@/schema-form/constants/formError';

import type { PendingFormErrorRecord } from '../../../../../../../errors';
import type { FieldNodeRuntime } from '../../../../../structures/record';
import { bundleChainErrors } from '../../report/bundleChainErrors';
import { collectChainRecords } from '../../report/collectChainRecords';
import { deliverChainRecords } from '../../report/deliverChainRecords';
import { abortFieldNodeChain, restoreChainReporters } from '../chainAbort';
import { flushFieldNodeSettings } from '../flushFieldNodeSettings';

/**
 * Report what an outermost chain collected, then apply the settings that waited for its end.
 * @param runtime - Tree that owned the chain
 * @param errors - Failures collected by the chain, in order
 * @param occurrences - Reportable occurrences of the chain, in order
 * @param pending - Warnings no occurrence carries; the chain's records are appended to it
 * @throws The collected failures and the error handlers' own, as one failure or one aggregate
 */
export const deliverChainOutcome = <Self>(
  runtime: FieldNodeRuntime<Self>,
  errors: unknown[],
  occurrences: NonNullable<FieldNodeRuntime<Self>['chainOccurrences']>,
  pending: PendingFormErrorRecord[],
): void => {
  let original: unknown;
  let handlerErrors: unknown[];
  let reportingFailure: ReturnType<typeof abortFieldNodeChain> | undefined;
  try {
    try {
      original = bundleChainErrors(errors);
      collectChainRecords(
        pending,
        occurrences,
        runtime.chainOrigin ?? FORM_ERROR_ORIGIN_WRITE,
      );
      handlerErrors = deliverChainRecords(
        runtime,
        pending,
        original,
        true,
        runtime.chainOrigin ?? FORM_ERROR_ORIGIN_WRITE,
      );
    } catch (error) {
      reportingFailure = abortFieldNodeChain(runtime, error, errors);
      throw reportingFailure.error;
    } finally {
      runtime.chainOrigin = undefined;
    }
    const exposed = !errors.length
      ? bundleChainErrors(handlerErrors)
      : handlerErrors.length
        ? bundleChainErrors([original, ...handlerErrors])
        : original;
    if (!errors.length && !handlerErrors.length) return;
    throw exposed;
  } finally {
    try {
      flushFieldNodeSettings(runtime, reportingFailure);
    } finally {
      if (reportingFailure) restoreChainReporters(reportingFailure);
    }
  }
};
