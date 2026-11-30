import { getItemEntries } from '../../../../blueprint';
import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';

/**
 * Read retained content through its only storage home, before interpretation.
 * @param input - Installed sources and stable slot lookup
 * @param source - Bound field with unsplit input or separately held contents
 * @param template - Authored names and positions that own their own sources
 * @param types - A selected container kind reads its envelope independently of the last write when the template
 * declares both properties and positions; otherwise the last raw write's container is read as written
 * @param includeProperties - Include raw named children for a container read or item transfer
 * @returns The field's own source, reconstructing installed array positions and requested properties
 */
export const readSelectedSourceValue = (
  input: SolveInput,
  source: FieldSource,
  template: BlueprintNode,
  types: readonly SchemaTypeName[] = [],
  includeProperties = false,
): ModelValue => {
  if (source.storage !== 'split' || source.value !== undefined)
    return source.value;
  const kind = types.find((type) => type !== 'null');
  const declaresBoth =
    template.childEntries.length > 0 &&
    (template.item !== undefined || template.prefixItems !== undefined);
  const container =
    declaresBoth &&
    (kind === 'object' || kind === 'array') &&
    types.every((type) => type === kind || type === 'null')
      ? kind
      : source.rawContainer;
  if (container === 'object') {
    if (!includeProperties || !source.object) return source.object;
    const entries = Object.entries(source.object);
    for (const { name, node } of template.childEntries) {
      const slot = input.resolveSourceSlot(
        [...source.path, name],
        node.id,
        source.slot,
      );
      const child = input.sources.get(slot);
      if (!child) continue;
      const value = readSelectedSourceValue(input, child, node, [], true);
      if (value !== undefined) entries.push([name, value]);
    }
    return Object.fromEntries(entries);
  }
  if (container !== 'array' || !source.array) return undefined;
  const extras = new Map(
    source.array.rawExtras.map(({ index, value }) => [index, value]),
  );
  return Array.from({ length: source.array.length }, (_, index) => {
    const children = getItemEntries(template, index).flatMap(({ node }) => {
      const key = input.resolveSourceSlot(
        [...source.path, index],
        node.id,
        source.slot,
      );
      const child = input.sources.get(key);
      return child === undefined ? [] : [{ child, node }];
    });
    const chosen =
      children.find(({ child }) => child.unboundItem) ??
      children.find(
        ({ child }) =>
          child.instance !== undefined &&
          input.previouslyLiveInstances.has(child.instance),
      ) ??
      children.find(({ child }) => child.instance !== undefined) ??
      children[0];
    return chosen
      ? readSelectedSourceValue(input, chosen.child, chosen.node, [], true)
      : extras.get(index);
  });
};
