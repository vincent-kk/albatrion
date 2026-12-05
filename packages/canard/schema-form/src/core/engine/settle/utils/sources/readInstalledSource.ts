import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { FieldSource } from '../../types/sourceState';
import { groupNamedStorageEntries } from './groupNamedStorageEntries';
import { readPositionBinding } from './readPositionBinding';
import { readSourceAt } from './readSourceAt';
import { readStorageEntries } from './readStorageEntries';

/**
 * Reassemble stored data for a move that crosses template boundaries.
 * @param sources - Installed sources before the array edit
 * @param template - Template owning this binding before the move
 * @param source - Raw source being moved to a different layout
 * @param layouts - Other potential layouts at this concrete address, in authored order
 * @param readLeaf - Optional reading of a scalar source for the consuming projection
 * @returns Stored value including opaque and inactive entries
 */
export function readInstalledSource(
  sources: ReadonlyMap<string, FieldSource>,
  template: BlueprintNode,
  source: FieldSource,
  layouts: readonly BlueprintNode[] = [template],
  readLeaf?: (source: FieldSource) => ModelValue,
): ModelValue {
  if (source.rawContainer === 'object') {
    const result = { ...source.object };
    for (const [name, entries] of groupNamedStorageEntries(layouts)) {
      const { node } = entries[0];
      if (node.kind === 'virtual') continue;
      const child = readSourceAt(sources, node, [...source.path, name], source);
      const value = readInstalledSource(
        sources,
        node,
        child,
        entries.map((entry) => entry.node),
        readLeaf,
      );
      if (value !== undefined)
        Object.defineProperty(result, name, {
          value,
          enumerable: true,
          configurable: true,
          writable: true,
        });
    }
    return result;
  }
  if (source.rawContainer !== 'array' || !source.array)
    return readLeaf ? readLeaf(source) : source.value;
  const extras = new Map(
    source.array.rawExtras.map(({ index, value }) => [index, value]),
  );
  return Array.from({ length: source.array.length }, (_, index) => {
    const item = readPositionBinding(sources, layouts, source, index);
    return item
      ? readInstalledSource(
          sources,
          item.entry.node,
          item.source,
          readStorageEntries(layouts, index).map(({ node }) => node),
          readLeaf,
        )
      : extras.get(index);
  });
}
