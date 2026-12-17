import { isArray } from '@winglet/common-utils/filter';

import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';
import {
  FIELD_RECORD_PATH,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import { FormWarningCode } from '../../../../../../errors';
import type { PendingFormErrorRecord } from '../../../../../../errors';
import type { FieldNodeRecord } from '../../../../structures/record';
import { indexFieldNodeWarning } from '../../../../structures/record';
import { assertFieldNodeWritable, disposeFieldNodeTree } from '../../../calculate';
import { rebuildRootExternalErrors } from '../entry/utils/rebuildRootExternalErrors';
import { dedupeWarningRecord } from '../report/dedupeWarningRecord';
import { readReferenceOnlySchemaPaths } from '../report/readReferenceOnlySchemaPaths';
import { captureChainError } from './captureChainError';
import { abortFieldNodeChain } from './chainAbort';
import { restoreAdoptedExternalErrors } from './restoreAdoptedExternalErrors';

/** Annotates the lazily created `pendingWarningRecords`; an argument-less `new Map()` would be `Map<any, any>`. */
type PendingWarningRecords = Map<string, PendingFormErrorRecord>;

/**
 * Transfer an open entry to a rebuilt root before its outer call completes.
 * @param previousRoot - Root being retired by the binding
 * @param nextRoot - Replacement with the same authored form lifetime
 * @returns Nothing; the replacement runtime owns pending chain state
 * @throws SchemaFormError with FormErrorCode.DisposedNodeWrite when either root is already retired,
 *   since adopting back into a retired root would make the adoption links a cycle
 */
export const adoptFieldNodeChain = <Self extends FieldNodeRecord<Self>>(
  previousRoot: Self,
  nextRoot: Self,
): void => {
  assertFieldNodeWritable(previousRoot);
  assertFieldNodeWritable(nextRoot);
  let aggregationFailure: { error: unknown } | undefined;
  try {
    rebuildRootExternalErrors(previousRoot);
  } catch (error) {
    aggregationFailure = { error };
  }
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
  try {
    if (aggregationFailure) captureChainError(next, aggregationFailure.error);
    try {
      restoreAdoptedExternalErrors(nextRoot);
    } catch (error) {
      captureChainError(next, error);
    }
    if (previous.pendingWarningRecords)
      for (const [key, record] of previous.pendingWarningRecords) {
        const parts: unknown =
          record.path === undefined ? undefined : JSON.parse(key);
        indexFieldNodeWarning(
          next,
          key,
          isArray(parts) && typeof parts[1] === 'string' ? parts[1] : undefined,
          record,
        );
      }
    if (next.errorReporter?.hasConsumer()) {
      const paths =
        next.rebuiltReferenceSchemaPaths ??
        readReferenceOnlySchemaPaths(
          previous.blueprint?.schema,
          next.blueprint?.schema,
        );
      if (paths.length) {
        const code = FormWarningCode.ResetRebuiltByReference;
        const record = dedupeWarningRecord(
          (next.warningKeys ??= new Set()),
          code,
          $.Root,
          $.Root,
          () => 'Form reset rebuilt the schema by reference',
          { details: { schemaPaths: paths } },
        );
        if (record) {
          const records: PendingWarningRecords = (next.pendingWarningRecords ??=
            new Map());
          records.set(JSON.stringify([code, $.Root]), record);
          next.chainOccurrences?.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
        }
      }
    }
    next.rebuiltReferenceSchemaPaths = undefined;
  } catch (error) {
    throw abortFieldNodeChain(next, error).error;
  } finally {
    previous.adoptedRoot = nextRoot;
    previous.entryDepth = 0;
    previous.batchDepth = 0;
    previous.pendingPublication = undefined;
    if (previous.inputEmissions !== undefined) previous.inputEmissions = undefined;
    previous.visitDepth = 0;
    previous.visitBatchEntry = undefined;
    previous.deliveries = undefined;
    previous.queuedNonSettleEvents = undefined;
    previous.hasStateChanged = undefined;
    previous.chainOccurrences = undefined;
    previous.enclosingChain = undefined;
    previous.pendingWarningRecords = undefined;
    previous.warningKeysByPath = undefined;
    disposeFieldNodeTree(previousRoot);
  }
};
