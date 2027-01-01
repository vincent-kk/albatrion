import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type {
  FieldNodeRecord,
  HeldIssue,
} from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';

/**
 * Replace scoped validator lists while reusing the previous reference for equal entries.
 * @param root - Live root owning the routed validation lists.
 * @param groups - What nodes show at places without a field; those outside the request keep what they have.
 * @param inScope - Membership in the merged validation request.
 */
export const replaceScopedUnboundValidationIssues = <
  Self extends FieldNodeRecord<Self>,
>(
  root: Self,
  groups: ReadonlyMap<Self, readonly HeldIssue[]>,
  inScope: (node: Self) => boolean,
): void => {
  const runtime = root.runtime;
  if (!groups.size && !runtime.unboundValidationErrors?.size) return;
  const lists: Map<Self, readonly ValidationIssue[]> =
    (runtime.unboundValidationErrors ??= new Map());
  for (const node of lists.keys()) {
    const current = groups.get(node);
    if (current || !inScope(node)) continue;
    lists.delete(node);
    runtime.combinedUnboundErrors?.delete(node);
    (runtime.unboundValidationChangedNodes ??= new Set()).add(node);
  }
  for (const [node, group] of groups) {
    if (!inScope(node)) continue;
    const current = group.map(({ shownIssue }) => shownIssue);
    if (primitiveArrayEqual(lists.get(node) ?? EMPTY_ARRAY, current)) continue;
    lists.set(node, current);
    runtime.combinedUnboundErrors?.delete(node);
    (runtime.unboundValidationChangedNodes ??= new Set()).add(node);
  }
};
