import { FormErrorCode, SchemaFormError } from '../../../../../../../errors';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { FEEDBACK_LIMIT } from '../../../constants/feedbackLimit';
import { captureChainError } from '../captureChainError';

/**
 * Drop the queued non-settlement events once their waves have used up the feedback limit.
 * @param runtime - Tree whose queue is dropped
 * @param isReported - Whether this delivery already reported the limit
 * @returns Nothing; the first drop of a delivery collects the limit as a failure
 */
export const discardExhaustedWave = <Self extends FieldNodeRecord<Self>>(
  runtime: Self['runtime'],
  isReported: boolean,
): void => {
  for (const node of runtime.queuedNonSettleEvents ?? [])
    node.__pendingNonSettleDelivery__ = undefined;
  runtime.queuedNonSettleEvents = undefined;
  if (!isReported)
    captureChainError(
      runtime,
      new SchemaFormError(
        FormErrorCode.FeedbackLimitExceeded,
        `Non-settlement feedback exceeded ${FEEDBACK_LIMIT} waves`,
      ),
    );
};
