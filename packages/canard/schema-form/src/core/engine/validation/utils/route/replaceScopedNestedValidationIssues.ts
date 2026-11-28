import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../record';
import type { ValidationIssue } from '../../types/issue';

/**
 * Replace scoped validator lists while reusing the previous reference for equal entries.
 * @param root - Live root owning the routed validation lists.
 * @param groups - New nested issues addressed to nodes within this request.
 * @param inScope - Membership in the merged validation request.
 */
export const replaceScopedNestedValidationIssues = <
  Self extends FieldNodeRecord<Self>,
>(
  root: Self,
  groups: ReadonlyMap<Self, readonly ValidationIssue[]> | undefined,
  inScope: (node: Self) => boolean,
): void => {
  const runtime = root.runtime;
  if (!groups && !runtime.nestedValueValidationErrors?.size) return;
  const lists: Map<Self, readonly ValidationIssue[]> =
    (runtime.nestedValueValidationErrors ??= new Map());
  for (const node of lists.keys()) {
    const current = groups?.get(node);
    if (current || !inScope(node)) continue;
    lists.delete(node);
    runtime.combinedNestedValueErrors?.delete(node);
    (runtime.nestedValueValidationChangedNodes ??= new Set()).add(node);
  }
  if (groups)
    for (const [node, current] of groups) {
      if (primitiveArrayEqual(lists.get(node) ?? EMPTY_ARRAY, current))
        continue;
      lists.set(node, current);
      runtime.combinedNestedValueErrors?.delete(node);
      (runtime.nestedValueValidationChangedNodes ??= new Set()).add(node);
    }
};
