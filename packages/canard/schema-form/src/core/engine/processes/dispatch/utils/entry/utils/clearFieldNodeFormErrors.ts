import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { FieldNodeEventType, queueNonSettleEvent } from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { isAutomaticValidation } from '../../../../../foundations/utils/validationMode/isAutomaticValidation';
import {
  routeValidationIssues,
  settleFieldNodeValidation,
  updateFieldNodeGlobalErrors,
} from '../../../../validate';
import { matchLastDelivery } from './clearFieldNodeFormErrors/matchLastDelivery';

/**
 * Clear both error layers at a form reset boundary before loading its value.
 * @param root - Live form root whose error lifetime is ending
 * @returns Nothing; changed occurrences are queued inside the current entry
 */
export const clearFieldNodeFormErrors = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): void => {
  const runtime = root.runtime;
  const rootExternalChanged = runtime.nodeErrors?.delete(root);
  const hasVerdict = runtime.routedValidationErrors !== undefined;
  const changed = routeValidationIssues([root], []);
  const unboundChanged =
    runtime.unboundValidationChangedNodes ?? new Set<Self>();
  matchLastDelivery(runtime, changed, unboundChanged);
  if (rootExternalChanged) changed.add(root);
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (!node) continue;
    if (runtime.nodeErrors?.has(node)) changed.add(node);
    for (const child of node.children ?? [])
      if (child.__parent__ === node) pending.push(child);
  }
  runtime.nodeErrors?.clear();
  runtime.externalContributions?.clear();
  runtime.pendingExternalErrorNodes = undefined;
  runtime.formExternalErrorGroups?.clear();
  updateFieldNodeGlobalErrors(root);
  // The form is told of its first verdict, which this is not.
  if (!hasVerdict) runtime.routedValidationErrors = undefined;
  for (const node of runtime.unboundExternalErrors?.keys() ?? EMPTY_ARRAY)
    unboundChanged.add(node);
  runtime.unboundExternalErrors?.clear();
  runtime.combinedUnboundErrors?.clear();
  runtime.unboundValidationChangedNodes = undefined;
  for (const node of unboundChanged)
    queueNonSettleEvent(
      node,
      FieldNodeEventType.UpdateUnboundError,
      EMPTY_ARRAY,
    );
  runtime.adoptedExternalErrors = undefined;
  runtime.adoptedFormErrorPaths = undefined;
  runtime.validationResult = undefined;
  runtime.verdict = undefined;
  runtime.issueChanges = undefined;
  runtime.hasValidationListChanged = undefined;
  if (!isAutomaticValidation(runtime.validationMode)) {
    runtime.validationStamp = (runtime.validationStamp ?? 0) + 1;
    settleFieldNodeValidation(root);
  }
  runtime.validationPendingTargets = undefined;
  runtime.validationChangedNodes = undefined;
  for (const node of changed)
    queueNonSettleEvent(node, FieldNodeEventType.UpdateError, []);
  queueNonSettleEvent(root, FieldNodeEventType.UpdateGlobalError, []);
};
