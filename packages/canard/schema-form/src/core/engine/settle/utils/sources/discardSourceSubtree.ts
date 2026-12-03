import type { BlueprintNode } from '../../../blueprint';
import type { SourceEditor } from '../../types/sourceInstall';
import { groupNamedStorageEntries } from './groupNamedStorageEntries';
import { readFixedPrefixLength } from './readFixedPrefixLength';
import { readStorageEntries } from './readStorageEntries';
import { sourceSlot } from './sourceSlot';

/**
 * Discard an installed item's source tree and all retained descendant folds.
 * @param sources - Caller or reaction version removing array membership
 * @param template - Layout of the discarded binding
 * @param slot - Installed binding key under its original parent
 * @param layouts - Potential layouts that supply the binding's children
 */
export function discardSourceSubtree(
  sources: SourceEditor,
  template: BlueprintNode,
  slot: string,
  layouts: readonly BlueprintNode[] = [template],
): void {
  const source = sources.get(slot);
  if (source === undefined) return;
  sources.set(slot, undefined);
  for (const [name, entries] of groupNamedStorageEntries(layouts)) {
    const { node } = entries[0];
    discardSourceSubtree(
      sources,
      node,
      sourceSlot([...source.path, name], node.id, slot),
      entries.map((entry) => entry.node),
    );
  }
  const length = Math.max(
    readFixedPrefixLength(layouts),
    source.itemBindingCount ?? source.array?.length ?? 0,
  );
  for (let index = 0; index < length; index++) {
    const entries = readStorageEntries(layouts, index);
    const children = entries.map(({ node }) => node);
    for (const node of children)
      discardSourceSubtree(
        sources,
        node,
        sourceSlot([...source.path, index], node.id, slot),
        children,
      );
  }
}
