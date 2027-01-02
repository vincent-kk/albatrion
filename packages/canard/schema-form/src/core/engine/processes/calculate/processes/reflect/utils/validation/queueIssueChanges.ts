import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { FieldNodeEventType, isTreeRecord, queueNonSettleEvent } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { readFieldNodeUnboundErrors } from '../../../../../validate';
import { restoreEqualList } from './queueIssueChanges/restoreEqualList';

/**
 * Tell the nodes, and the form, whose issues are others than at the last delivery. A list that is equal again is the former object, so
 * a batch that leads back to the start tells nobody. A record that has left hears nothing.
 * @param root - The form.
 */
export function queueIssueChanges<Self extends FieldNodeRecord<Self>>(root: Self): void {
  const { runtime } = root;
  const { issueChanges } = runtime;
  if (!issueChanges) return;
  runtime.issueChanges = undefined;
  const { ownErrors, unboundErrors, globalErrors: formerGlobalErrors } = issueChanges;
  for (const [node, list] of ownErrors)
    if (isTreeRecord<Self>(node, runtime) && !node.isDetached && !restoreEqualList(runtime.validationErrors, node, list))
      queueNonSettleEvent(node, FieldNodeEventType.UpdateError, runtime.validationErrors?.get(node) ?? EMPTY_ARRAY);
  for (const [node, list] of unboundErrors)
    if (!node.isDetached && !restoreEqualList(runtime.unboundValidationErrors, node, list))
      queueNonSettleEvent(node, FieldNodeEventType.UpdateUnboundError, readFieldNodeUnboundErrors(node));
  const { globalErrors } = runtime;
  if (globalErrors === formerGlobalErrors) return;
  if (primitiveArrayEqual(formerGlobalErrors ?? EMPTY_ARRAY, globalErrors ?? EMPTY_ARRAY)) runtime.globalErrors = formerGlobalErrors;
  else queueNonSettleEvent(root, FieldNodeEventType.UpdateGlobalError, globalErrors ?? EMPTY_ARRAY);
}
