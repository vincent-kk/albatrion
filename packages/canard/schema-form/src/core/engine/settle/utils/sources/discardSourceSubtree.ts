import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { SourceEditor } from '../../types/sourceInstall';
import { sourceSlot } from './sourceSlot';

/**
 * Discard an installed item's source tree and all retained descendant folds.
 * @param sources - Caller or reaction version removing array membership
 * @param template - Layout of the discarded binding
 * @param slot - Installed binding key under its original parent
 */
export function discardSourceSubtree(
  sources: SourceEditor,
  template: BlueprintNode,
  slot: string,
): void {
  const source = sources.get(slot);
  if (source === undefined) return;
  sources.set(slot, undefined);
  for (const { name, node } of template.childEntries)
    discardSourceSubtree(
      sources,
      node,
      sourceSlot([...source.path, name], node.id, slot),
    );
  for (let index = 0; index < (source.array?.length ?? 0); index++)
    for (const { node } of getItemEntries(template, index))
      discardSourceSubtree(
        sources,
        node,
        sourceSlot([...source.path, index], node.id, slot),
      );
}
