import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { FieldNodeEventType, queueNonSettleEvent } from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';
import {
  type ValidationIssue,
  readFieldNodeUnboundErrors,
} from '../../../../validation';

/**
 * Replace unbound Form-prop assignments and release owners that received the previous list.
 * @param root - Live root whose unbound external lists belong exclusively to the Form prop.
 * @param groups - Current routed lists, empty when no unbound issues are delivered.
 */
export const replaceUnboundExternalErrors = <
  Self extends FieldNodeRecord<Self>,
>(
  root: Self,
  groups: ReadonlyMap<Self, readonly ValidationIssue[]> | undefined,
): void => {
  const runtime = root.runtime;
  if (!groups && !runtime.unboundExternalErrors?.size) return;
  const lists: Map<Self, readonly ValidationIssue[]> =
    (runtime.unboundExternalErrors ??= new Map());
  for (const node of lists.keys())
    if (!groups?.has(node)) update(node, EMPTY_ARRAY);
  if (groups)
    for (const [node, issues] of groups)
      if (!primitiveArrayEqual(lists.get(node) ?? EMPTY_ARRAY, issues))
        update(node, issues);

  /**
   * Commit the source list and queue the combined read for listeners.
   * @param node - Owner of the changed unbound external list.
   * @param issues - Current external issues, empty after removal.
   */
  function update(node: Self, issues: readonly ValidationIssue[]) {
    if (issues.length) lists.set(node, issues);
    else lists.delete(node);
    runtime.combinedUnboundErrors?.delete(node);
    queueNonSettleEvent(
      node,
      FieldNodeEventType.UpdateUnboundError,
      readFieldNodeUnboundErrors(node),
    );
  }
};
