import {
  FIELD_RECORD_PATH,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import type { ChainRuntime, FieldNodeRecord } from '../../../../../structures/record';

/**
 * Every slot of the open chain a replacement takes over, each one required so that a slot added to `ChainRuntime` fails
 * the type check here until it is handed over or named as staying: `adoptedRoot` links the retired tree to its
 * replacement, and `isReportingErrors` is restored by the report that set it, on the runtime it set it on.
 */
type HandedOverChain<Self> = {
  [Slot in Exclude<
    keyof ChainRuntime<Self>,
    'adoptedRoot' | 'isReportingErrors'
  >]: ChainRuntime<Self>[Slot];
};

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
  const chain: HandedOverChain<Self> = {
    entryDepth: previous.entryDepth,
    batchDepth: previous.batchDepth,
    visitDepth: previous.visitDepth,
    visitBatchEntry: previous.visitBatchEntry,
    chainRoot: nextRoot,
    chainInitialOutputValue: previous.chainInitialOutputValue,
    chainOrigin: previous.chainOrigin,
    chainErrors: previous.chainErrors,
    chainOccurrences: previous.chainOccurrences,
    enclosingChain: previous.enclosingChain,
    currentListener: previous.currentListener,
    feedbackBudget: previous.feedbackBudget,
    feedbackBlockedListeners: previous.feedbackBlockedListeners,
    isFeedbackLimitReported: previous.isFeedbackLimitReported,
    observerDepth: previous.observerDepth,
    isObserverLimitReached: previous.isObserverLimitReached,
    hasStateChanged: previous.hasStateChanged,
  };
  Object.assign(next, chain);
  next.errorReporter ??= previous.errorReporter;
  next.validationTargets = previous.validationTargets?.size
    ? new Set([nextRoot])
    : undefined;
  next.deliveries = previous.deliveries;
  next.queuedNonSettleEvents = previous.queuedNonSettleEvents;
  next.adoptedExternalErrors = new Map(previous.adoptedExternalErrors);
  next.adoptedFormErrorPaths = new Set(previous.adoptedFormErrorPaths);
  for (const { path } of previous.formExternalErrorGroups?.keys() ?? [])
    next.adoptedFormErrorPaths.add(path);
  for (const [node, errors] of previous.nodeErrors ?? [])
    if (
      node !== null &&
      typeof node === 'object' &&
      FIELD_RECORD_PATH in node &&
      typeof node.path === 'string'
    )
      next.adoptedExternalErrors.set(node.path, errors);
};
