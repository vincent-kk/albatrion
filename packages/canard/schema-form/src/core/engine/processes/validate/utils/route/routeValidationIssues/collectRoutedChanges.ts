import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Fn } from '@aileron/declare';

import { isTreeRecord } from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';

/**
 * Find the nodes whose displayed validator issues differ after a routing pass.
 * @param runtime - Tree the nodes belong to; keys of other trees are skipped
 * @param before - Issue lists shown before the pass
 * @param next - Issue lists of the pass; a list equal to the earlier one is replaced by it, to keep its identity
 * @param inScope - Whether the pass covers a node
 * @returns The changed nodes, earlier list owners first
 */
export const collectRoutedChanges = <Self extends FieldNodeRecord<Self>>(
  runtime: Self['runtime'],
  before: ReadonlyMap<unknown, readonly unknown[]>,
  next: Map<unknown, readonly unknown[]>,
  inScope: Fn<[node: Self], boolean>,
): Set<Self> => {
  const changed = new Set<Self>();
  const candidates = new Set(before.keys());
  for (const node of next.keys()) candidates.add(node);
  for (const node of candidates) {
    if (!isTreeRecord<Self>(node, runtime) || !inScope(node)) continue;
    const current = node;
    const oldIssues = before.get(node) ?? EMPTY_ARRAY;
    const newIssues = next.get(node) ?? EMPTY_ARRAY;
    if (primitiveArrayEqual(oldIssues, newIssues)) {
      if (newIssues.length) next.set(node, oldIssues);
    } else changed.add(current);
  }
  return changed;
};
