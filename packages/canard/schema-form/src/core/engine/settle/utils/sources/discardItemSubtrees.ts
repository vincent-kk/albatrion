import type { BlueprintNode } from '../../../blueprint';
import type { SourceInstall } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';
import { discardSourceSubtree } from './discardSourceSubtree';
import { readStorageEntries } from './readStorageEntries';
import { sourceSlot } from './sourceSlot';

/**
 * Discard the item subtrees beyond a kept extent and the fixed positions, up to the previous extent.
 * @param context - Working store receiving the removals
 * @param layouts - Array templates whose item entries own the subtrees
 * @param previous - Source as installed before this write
 * @param kept - Number of leading positions the write keeps
 */
export function discardItemSubtrees(
  context: SourceInstall,
  layouts: readonly BlueprintNode[],
  previous: FieldSource,
  kept: number,
): void {
  const from = layouts.reduce(
    (length, { prefixItems }) => Math.max(length, prefixItems?.length ?? 0),
    kept,
  );
  for (let index = from; index < (previous.array?.length ?? 0); index++) {
    const children = readStorageEntries(layouts, index).map(({ node }) => node);
    for (const node of children)
      discardSourceSubtree(
        context.sources,
        node,
        sourceSlot([...previous.path, index], node.id, previous.slot),
        children,
      );
  }
}
