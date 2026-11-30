import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { SourceInstall } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';
import { discardSourceSubtree } from './discardSourceSubtree';
import { sourceSlot } from './sourceSlot';

/**
 * Discard the item subtrees beyond a kept extent and the fixed positions, up to the previous extent.
 * @param context - Working store receiving the removals
 * @param template - Array template whose item entries own the subtrees
 * @param previous - Source as installed before this write
 * @param kept - Number of leading positions the write keeps
 */
export function discardItemSubtrees(
  context: SourceInstall,
  template: BlueprintNode,
  previous: FieldSource,
  kept: number,
): void {
  const from = Math.max(kept, template.prefixItems?.length ?? 0);
  for (let index = from; index < (previous.array?.length ?? 0); index++)
    for (const { node } of getItemEntries(template, index))
      discardSourceSubtree(
        context.sources,
        node,
        sourceSlot([...previous.path, index], node.id, previous.slot),
      );
}
