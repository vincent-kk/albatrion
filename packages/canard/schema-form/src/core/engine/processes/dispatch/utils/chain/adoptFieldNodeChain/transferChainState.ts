import {
  FIELD_RECORD_PATH,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import type { FieldNodeRecord } from '../../../../../structures/record';

/**
 * Hand the open chain, its queues and the external errors still held by path to a rebuilt root.
 * @param previousRoot - Root being retired; its own state is left as it is
 * @param nextRoot - Replacement whose runtime receives the state
 */
export const transferChainState = <Self extends FieldNodeRecord<Self>>(
  previousRoot: Self,
  nextRoot: Self,
): void => {
  const previous = previousRoot.runtime;
  const next = nextRoot.runtime;
  next.entryDepth = previous.entryDepth;
  next.chainRoot = nextRoot;
  next.chainInitialOutputValue = previous.chainInitialOutputValue;
  next.chainErrors = previous.chainErrors;
  next.chainOrigin = previous.chainOrigin;
  next.chainOccurrences = previous.chainOccurrences;
  next.enclosingChain = previous.enclosingChain;
  next.errorReporter ??= previous.errorReporter;
  next.feedbackBudget = previous.feedbackBudget;
  next.feedbackBlockedListeners = previous.feedbackBlockedListeners;
  next.isFeedbackLimitReported = previous.isFeedbackLimitReported;
  next.currentListener = previous.currentListener;
  next.onChangeBudget = previous.onChangeBudget;
  next.isObserverLimitReached = previous.isObserverLimitReached;
  next.batchDepth = previous.batchDepth;
  next.visitDepth = previous.visitDepth;
  next.visitBatchEntry = previous.visitBatchEntry;
  next.validationTargets = previous.validationTargets?.size
    ? new Set([nextRoot])
    : undefined;
  next.deliveries = previous.deliveries;
  next.queuedNonSettleEvents = previous.queuedNonSettleEvents;
  next.hasStateChanged = previous.hasStateChanged;
  next.adoptedExternalErrors = new Map(previous.adoptedExternalErrors);
  for (const [node, errors] of previous.nodeErrors ?? [])
    if (
      node !== null &&
      typeof node === 'object' &&
      FIELD_RECORD_PATH in node &&
      typeof node.path === 'string'
    )
      next.adoptedExternalErrors.set(node.path, errors);
};
