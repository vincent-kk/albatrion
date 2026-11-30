import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { FieldSource } from '../../types/sourceState';
import { readPositionBinding } from './readPositionBinding';
import { readSourceAt } from './readSourceAt';

/**
 * Reassemble stored data for a move that crosses template boundaries.
 * @param sources - Installed sources before the array edit
 * @param template - Template owning this binding before the move
 * @param source - Raw source being moved to a different layout
 * @returns Stored value including opaque and inactive entries
 */
export function readInstalledSource(
  sources: ReadonlyMap<string, FieldSource>,
  template: BlueprintNode,
  source: FieldSource,
): ModelValue {
  if (source.rawContainer === 'object') {
    const result = { ...source.object };
    for (const { name, node } of template.childEntries) {
      if (node.kind === 'virtual') continue;
      const child = readSourceAt(sources, node, [...source.path, name], source);
      const value = readInstalledSource(sources, node, child);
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
  if (source.rawContainer !== 'array' || !source.array) return source.value;
  const extras = new Map(
    source.array.rawExtras.map(({ index, value }) => [index, value]),
  );
  return Array.from({ length: source.array.length }, (_, index) => {
    const item = readPositionBinding(sources, template, source, index);
    return item
      ? readInstalledSource(sources, item.entry.node, item.source)
      : extras.get(index);
  });
}
