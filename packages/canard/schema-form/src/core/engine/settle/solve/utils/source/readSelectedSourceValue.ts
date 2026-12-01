import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';
import { findItemBinding } from '../../../utils/sources/findItemBinding';
import { groupNamedStorageEntries } from '../../../utils/sources/groupNamedStorageEntries';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';

/**
 * Read retained content through its only storage home, before interpretation.
 * @param input - Installed sources and stable slot lookup
 * @param source - Bound field with unsplit input or separately held contents
 * @param template - Authored names and positions that own their own sources
 * @param types - A selected container kind can read its envelope independently of the last write
 * @param includeProperties - Include raw named children for a container read or item transfer
 * @param layouts - All layouts that may store children at this address
 * @returns The field's own source, reconstructing installed array positions and requested properties
 */
export const readSelectedSourceValue = (
  input: SolveInput,
  source: FieldSource,
  template: BlueprintNode,
  types: readonly SchemaTypeName[] = [],
  includeProperties = false,
  layouts: readonly BlueprintNode[] = [template],
): ModelValue => {
  if (source.storage !== 'split' || source.value !== undefined)
    return source.value;
  const kind = types.find((type) => type !== 'null');
  const container =
    (kind === 'object' || kind === 'array') &&
    types.every((type) => type === kind || type === 'null')
      ? kind
      : source.rawContainer;
  if (container === 'object') {
    if (!includeProperties || !source.object) return source.object;
    const entries = Object.entries(source.object);
    for (const [name, declarations] of groupNamedStorageEntries(layouts)) {
      const { node } = declarations[0];
      const slot = input.resolveSourceSlot(
        [...source.path, name],
        node.id,
        source.slot,
      );
      const child = input.sources.get(slot);
      if (!child) continue;
      const value = readSelectedSourceValue(
        input,
        child,
        node,
        [],
        true,
        declarations.map((entry) => entry.node),
      );
      if (value !== undefined) entries.push([name, value]);
    }
    return Object.fromEntries(entries);
  }
  if (container !== 'array' || !source.array) return undefined;
  const extras = new Map(
    source.array.rawExtras.map(({ index, value }) => [index, value]),
  );
  return Array.from({ length: source.array.length }, (_, index) => {
    const path = [...source.path, index];
    const positionLayouts = readStorageEntries(layouts, index);
    const binding = findItemBinding(positionLayouts, ({ node }) =>
      input.sources.get(input.resolveSourceSlot(path, node.id, source.slot)),
    );
    return binding
      ? readSelectedSourceValue(
          input,
          binding.source,
          binding.entry.node,
          [],
          true,
          positionLayouts.map(({ node }) => node),
        )
      : extras.get(index);
  });
};
