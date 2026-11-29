import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { FieldNodeEventType, queueNonSettleEvent } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { ValidationMode } from '../../../../types/state';
import {
  routeValidationIssues,
  settleFieldNodeValidation,
} from '../../../../validation';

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
  const changed = routeValidationIssues([root], []);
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
  runtime.formExternalErrorGroups?.clear();
  const nestedChanged =
    runtime.nestedValueValidationChangedNodes ?? new Set<Self>();
  for (const node of runtime.nestedValueExternalErrors?.keys() ?? EMPTY_ARRAY)
    nestedChanged.add(node);
  runtime.nestedValueExternalErrors?.clear();
  runtime.combinedNestedValueErrors?.clear();
  runtime.nestedValueValidationChangedNodes = undefined;
  for (const node of nestedChanged)
    queueNonSettleEvent(
      node,
      FieldNodeEventType.UpdateNestedValueError,
      EMPTY_ARRAY,
    );
  runtime.adoptedExternalErrors = undefined;
  runtime.validationResult = undefined;
  runtime.hasValidationListChanged = undefined;
  if (
    !((runtime.validationMode ?? ValidationMode.None) & ValidationMode.OnChange)
  ) {
    runtime.validationStamp = (runtime.validationStamp ?? 0) + 1;
    settleFieldNodeValidation(root);
  }
  runtime.validationPendingTargets = undefined;
  runtime.validationChangedNodes = undefined;
  for (const node of changed)
    queueNonSettleEvent(node, FieldNodeEventType.UpdateError, []);
  queueNonSettleEvent(root, FieldNodeEventType.UpdateGlobalError, []);
};
