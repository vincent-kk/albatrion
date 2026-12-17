import type { Nullable } from '@aileron/declare';

import {
  FORM_ERROR_LEVEL_ERROR,
  FORM_ERROR_ORIGIN_VALIDATE,
} from '@/schema-form/constants/formError';

import {
  FormErrorCode,
  JSONSchemaError,
  SchemaFormError,
} from '../../../../../../errors';
import type { FieldNodeRecord } from '../../../../structures/record';
import { ValidationMode } from '../../../../foundations/types/state';
import { isAutomaticValidation } from '../../../../foundations/utils/validationMode/isAutomaticValidation';
import type { ValidationIssue } from '../../../validate';
import {
  isFieldNodeValidationCurrent,
  isFieldNodeValidationLifetimeCurrent,
  readFieldNodeValidationCommit,
  releaseFieldNodeRevealHistory,
  retainEqualValidationIssues,
  routeValidationIssues,
  runFieldNodeValidation,
  settleFieldNodeValidation,
} from '../../../validate';
import { deliverValidationWave } from '../chain/deliverValidationWave';
import { flushFieldNodeSettings } from '../chain/flushFieldNodeSettings';
import { requestFieldNodeValidationWave } from '../chain/requestFieldNodeValidationWave';
import { bundleChainErrors } from '../report/bundleChainErrors';
import { createFormErrorRecord } from '../report/createFormErrorRecord';
import { deliverChainRecords } from '../report/deliverChainRecords';
import { readFormErrorCode } from '../report/readFormErrorCode';

/**
 * Revalidate the current emitted snapshot on explicit request.
 * @param node - Root or subtree whose displayed errors should refresh.
 * @returns The unfiltered whole-schema verdict; the previous list when the fresh verdict deep-equals it.
 * Retired occurrences validate their frozen snapshot without publishing results.
 * @throws A structured validator compilation or execution failure.
 */
export const dispatchValidate = async <Self extends FieldNodeRecord<Self>>(
  node: Self,
): Promise<readonly ValidationIssue[]> => {
  const root = node.rootNode;
  const runtime = root.runtime;
  if (runtime.validationMode === ValidationMode.None) return [];
  if (node.isDisposed || node.rootNode.isDisposed)
    return (await runFieldNodeValidation(node)) ?? [];
  if (node === node.rootNode) {
    runtime.validationStamp = (runtime.validationStamp ?? 0) + 1;
    runtime.validationPendingTargets = undefined;
  } else runtime.validationStamp ??= 0;
  const stamp = runtime.validationStamp;
  const running =
    node === node.rootNode ? { stamp, targets: new Set([node]) } : undefined;
  if (running) runtime.activeValidationRun = running;
  const initialCommit = runtime.commitNumber ?? 0;
  const validatedValue = root.__outputValue__;
  const validatedContext = runtime.context;
  const loadStamp = runtime.validationLoadStamp;
  const epoch = runtime.validationEpoch;
  let result: Nullable<readonly ValidationIssue[]>;
  try {
    result = await runFieldNodeValidation(node);
  } catch (failure) {
    if (node.isDisposed || !isFieldNodeValidationLifetimeCurrent(root, epoch))
      throw failure;
    const compileFailure =
      failure instanceof SchemaFormError &&
      failure.code === FormErrorCode.ValidatorCompileFailed;
    if (compileFailure && loadStamp !== runtime.validationLoadStamp)
      throw failure;
    if (compileFailure) {
      runtime.isValidationUnavailable = true;
      settleFieldNodeValidation(node);
    } else if (node === node.rootNode) settleFieldNodeValidation(node, stamp);
    if (node.isDisposed || !isFieldNodeValidationLifetimeCurrent(root, epoch))
      throw failure;
    const firstReport = !compileFailure || !runtime.isValidationCompileReported;
    if (compileFailure) runtime.isValidationCompileReported = true;
    if (firstReport && runtime.errorReporter?.hasConsumer()) {
      const details =
        failure instanceof SchemaFormError || failure instanceof JSONSchemaError
          ? failure.details
          : undefined;
      const record = createFormErrorRecord(
        true,
        readFormErrorCode(failure),
        FORM_ERROR_LEVEL_ERROR,
        () => (failure instanceof Error ? failure.message : String(failure)),
        {
          error: failure,
          ...(details ? { details } : {}),
          origin: FORM_ERROR_ORIGIN_VALIDATE,
        },
      );
      const handlerErrors = deliverChainRecords(
        runtime,
        record ? [record] : [],
        failure,
        true,
        FORM_ERROR_ORIGIN_VALIDATE,
      );
      if (handlerErrors.length)
        throw bundleChainErrors([failure, ...handlerErrors]);
    }
    throw failure;
  } finally {
    if (running && runtime.activeValidationRun === running)
      runtime.activeValidationRun = undefined;
    flushFieldNodeSettings(runtime);
  }
  if (!isFieldNodeValidationCurrent(node, loadStamp, epoch, stamp))
    return result ?? [];
  if (result === null) {
    if (node === node.rootNode) settleFieldNodeValidation(node, stamp);
    return [];
  }
  const commit = readFieldNodeValidationCommit(
    root,
    initialCommit,
    validatedValue,
    validatedContext,
  );
  if (commit === undefined) {
    if (node === node.rootNode) {
      if (isAutomaticValidation(runtime.validationMode))
        requestFieldNodeValidationWave(node);
      else settleFieldNodeValidation(node, stamp);
    }
    return result;
  }
  const issues = retainEqualValidationIssues(node, result);
  routeValidationIssues([node], issues);
  runtime.validationResult = { commit, issues };
  if (node === node.rootNode) {
    if (runtime.isValidationPending) settleFieldNodeValidation(node, stamp);
    else releaseFieldNodeRevealHistory(node);
  }
  if (isFieldNodeValidationCurrent(node, loadStamp, epoch, stamp, commit))
    deliverValidationWave(node, issues, commit);
  return issues;
};
