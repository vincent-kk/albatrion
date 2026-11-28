import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { FieldNodeEventType, queueNonSettleEvent } from '../../../../../record';
import type { FieldNodeRecord } from '../../../../../record';
import {
  type ValidationIssue,
  readFieldNodeNestedValueErrors,
} from '../../../../../validation';

/**
 * Replace nested Form-prop assignments and release owners that received the previous list.
 * @param root - Live root whose nested external lists belong exclusively to the Form prop.
 * @param groups - Current routed lists, empty when no nested issues are delivered.
 */
export const replaceNestedExternalErrors = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  groups: ReadonlyMap<Self, readonly ValidationIssue[]> | undefined,
): void => {
  const runtime = root.runtime;
  if (!groups && !runtime.nestedValueExternalErrors?.size) return;
  const lists: Map<Self, readonly ValidationIssue[]> =
    (runtime.nestedValueExternalErrors ??= new Map());
  for (const node of lists.keys())
    if (!groups?.has(node)) update(node, EMPTY_ARRAY);
  if (groups)
    for (const [node, issues] of groups)
      if (!primitiveArrayEqual(lists.get(node) ?? EMPTY_ARRAY, issues))
        update(node, issues);

  /**
   * Commit the source list and queue the combined read for listeners.
   * @param node - Owner of the changed nested external list.
   * @param issues - Current external issues, empty after removal.
   */
  function update(node: Self, issues: readonly ValidationIssue[]) {
    if (issues.length) lists.set(node, issues);
    else lists.delete(node);
    runtime.combinedNestedValueErrors?.delete(node);
    queueNonSettleEvent(
      node,
      FieldNodeEventType.UpdateNestedValueError,
      readFieldNodeNestedValueErrors(node),
    );
  }
};
