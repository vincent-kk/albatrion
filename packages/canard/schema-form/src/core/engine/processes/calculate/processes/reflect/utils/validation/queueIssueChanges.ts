import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { FieldNodeEventType, isTreeRecord, queueNonSettleEvent } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { placeKeptIssues, readFieldNodeUnboundErrors } from '../../../../../validate';
import { openIssueChanges } from './openIssueChanges';

/**
 * Finish what a change of the form did to the validator issues it shows: those at places with another editor go to that node, and
 * each node whose list is another one than at the last delivery hears of it, as does the form. A list that is equal again is the former
 * object, and a record that has left hears nothing.
 * @param root - Live form root with the final tree.
 * @param turned - Records that hold their values in another way than at the last delivery.
 */
export function queueIssueChanges<Self extends FieldNodeRecord<Self>>(root: Self, turned: Iterable<Self>): void {
  const { runtime } = root;
  if (!runtime.pendingIssueChanges && !runtime.effectiveValidationErrors?.length) return;
  const paths = [...turned].flatMap(({ isDetached, path }) => (isDetached ? [] : path));
  if (!runtime.pendingIssueChanges && !paths.length) return;
  const former = openIssueChanges(runtime);
  runtime.pendingIssueChanges = undefined;
  const places = new Set([...former.reassignedPaths, ...paths]);
  if (places.size) placeKeptIssues(root, places, former);
  for (const [node, list] of former.own) {
    if (!isTreeRecord<Self>(node, runtime) || node.isDetached) continue;
    const next = runtime.validationErrors?.get(node) ?? EMPTY_ARRAY;
    if (!primitiveArrayEqual(list, next)) queueNonSettleEvent(node, FieldNodeEventType.UpdateError, next);
    else if (list.length) runtime.validationErrors?.set(node, list);
  }
  for (const [node, list] of former.unbound) {
    if (node.isDetached) continue;
    if (!primitiveArrayEqual(list, runtime.unboundValidationErrors?.get(node) ?? EMPTY_ARRAY))
      queueNonSettleEvent(node, FieldNodeEventType.UpdateUnboundError, readFieldNodeUnboundErrors(node));
    else if (list.length) runtime.unboundValidationErrors?.set(node, list);
  }
  const { globalErrors } = runtime;
  if (globalErrors === former.globalErrors) return;
  if (primitiveArrayEqual(former.globalErrors ?? EMPTY_ARRAY, globalErrors ?? EMPTY_ARRAY)) runtime.globalErrors = former.globalErrors;
  else queueNonSettleEvent(root, FieldNodeEventType.UpdateGlobalError, globalErrors ?? EMPTY_ARRAY);
}
