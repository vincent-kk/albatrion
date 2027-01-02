import { FormErrorCode, SchemaFormError } from '../../../../../../errors';
import type { FieldNodeRuntime } from '../../../../structures/record';
import { FEEDBACK_LIMIT } from '../../constants/feedbackLimit';
import { captureChainError } from './captureChainError';

/**
 * Refuse a listener write after the outer chain has delivered its last allowed feedback wave.
 * @param runtime - Live root runtime of the attempted write
 * @returns Whether the caller must skip the entire write without entering a chain
 */
export const refuseListenerFeedback = <Self>(
  runtime: FieldNodeRuntime<Self>,
): boolean => {
  if (
    !runtime.entryDepth ||
    !runtime.currentListener ||
    (runtime.feedbackBudget ?? 0) < FEEDBACK_LIMIT
  )
    return false;
  (runtime.feedbackBlockedListeners ??= new Set()).add(runtime.currentListener);
  if (!runtime.isFeedbackLimitReported) {
    captureChainError(
      runtime,
      new SchemaFormError(
        FormErrorCode.FeedbackLimitExceeded,
        `Listener feedback exceeded ${FEEDBACK_LIMIT} waves`,
      ),
    );
    runtime.isFeedbackLimitReported = true;
  }
  return true;
};
