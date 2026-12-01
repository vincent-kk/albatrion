import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';
import { groupNamedStorageEntries } from '../../../utils/sources/groupNamedStorageEntries';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';

/**
 * Read retained content through its only storage home, before interpretation.
 * @param input - Installed sources and stable slot lookup
 * @param source - Bound field with unsplit input or separately held contents
 * @param template - Authored names and positions that own their own sources
 * @param types - Accepted types of the current field's reading
 * @param includeProperties - Include raw named children for a container read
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
      : (source.rawContainer ??
        (source.array?.isExtentOnly ? 'array' : undefined));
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
    const first = positionLayouts[0];
    const item =
      first &&
      input.sources.get(
        input.resolveSourceSlot(path, first.node.id, source.slot),
      );
    if (!item) return extras.get(index);
    const template =
      positionLayouts.find(({ node }) => node.id === item.template)?.node ??
      first.node;
    return readSelectedSourceValue(
      input,
      item,
      template,
      [],
      true,
      positionLayouts.map(({ node }) => node),
    );
  });
};
