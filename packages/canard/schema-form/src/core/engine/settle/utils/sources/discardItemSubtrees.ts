import type { BlueprintNode } from '../../../blueprint';
import type { SourceInstall } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';
import { discardSourceSubtree } from './discardSourceSubtree';
import { readStorageEntries } from './readStorageEntries';
import { sourceSlot } from './sourceSlot';

/**
 * Discard item sources beyond the replacement's extent, including fixed positions.
 * @param context - Working store receiving the removals
 * @param layouts - Array templates whose item entries own the subtrees
 * @param previous - Source as installed before this write
 * @param kept - Number of leading positions the write keeps
 * @param keepInactive - Preserve inactive positions of a container whose own kind changes
 */
export function discardItemSubtrees(
  context: SourceInstall,
  layouts: readonly BlueprintNode[],
  previous: FieldSource,
  kept: number,
  keepInactive = false,
): void {
  const length = layouts.reduce(
    (length, { prefixItems }) => Math.max(length, prefixItems?.length ?? 0),
    previous.itemBindingCount ?? previous.array?.length ?? 0,
  );
  for (let index = kept; index < length; index++) {
    const children = readStorageEntries(layouts, index).map(({ node }) => node);
    for (const node of children) {
      const slot = sourceSlot(
        [...previous.path, index],
        node.id,
        previous.slot,
      );
      if (keepInactive && !context.resetsScope) {
        const child = context.sources.get(slot);
        if (
          child &&
          (child.instance === undefined ||
            !context.baseline.fields.has(child.instance)) &&
          !context.wasSuppliedInStep?.(child)
        )
          continue;
      }
      discardSourceSubtree(context.sources, node, slot, children);
    }
  }
}
