// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BlueprintNode } from '../../../../../../../../blueprint/index';
import type { SolveInput } from '../../../../../../../types/solve';
import type { FieldSource } from '../../../../../../../types/sourceState';
import { groupNamedStorageEntries } from '../../../../../../../utils/sources/groupNamedStorageEntries';
import { readStorageEntries } from '../../../../../../../utils/sources/readStorageEntries';
import type {
  BoundSourceReading,
  SourceReading,
  SourceReadingIndex,
} from '../../../../../../utils/source/readSelectedSourceValue/sourceReading';

/**
 * Resolve each installed child binding before assembling any ancestor's raw value.
 * @param input - Fixed source store and slot lookup for this reading
 * @param source - Address whose container is requested
 * @param container - Selected storage channel; named expansion is explicit
 * @param layouts - All storage routes at this address, in authored order
 * @param index - Bindings for this source store in the current equation layout
 * @returns A reconstruction plan preserving precisely the selected source aliases
 */
export function bindSourceReading(
  input: SolveInput,
  source: FieldSource,
  container: 'object' | 'array' | undefined,
  layouts: readonly BlueprintNode[],
  index: SourceReadingIndex,
): BoundSourceReading {
  if (source.storage !== 'split' || source.value !== undefined)
    return { reading: { kind: 'value', value: source.value }, isStable: true };
  if (container === undefined)
    return { reading: { kind: 'value', value: undefined }, isStable: true };
  const key = container + ':' + layouts.map(({ id }) => id).join(',');
  let indexed = index.get(source);
  if (!indexed) {
    indexed = { variants: new Map() };
    index.set(source, indexed);
  }
  const cached = indexed.variants.get(key);
  if (cached) return cached;
  let isStable = true;
  const bindChild = (
    child: FieldSource,
    templates: readonly BlueprintNode[],
  ) => {
    const bound = bindSourceReading(
      input,
      child,
      child.rawContainer,
      templates,
      index,
    );
    isStable &&= bound.isStable;
    return bound.reading;
  };
  let reading: SourceReading = { kind: 'value', value: undefined };
  if (container === 'object' && source.object) {
    const properties: [string, SourceReading][] = [];
    for (const [name, declarations] of groupNamedStorageEntries(layouts)) {
      const { node } = declarations[0];
      const child = input.sources.get(
        input.resolveSourceSlot([...source.path, name], node.id, source.slot),
      );
      if (child)
        properties.push([
          name,
          bindChild(
            child,
            declarations.map((entry) => entry.node),
          ),
        ]);
    }
    isStable &&= layouts.every(
      ({ materializeChildren, childEntries }) =>
        !materializeChildren || childEntries.length > 0,
    );
    reading = { kind: 'object', source: source.object, properties };
  }
  if (container === 'array' && source.array) {
    const extras = new Map(
      source.array.rawExtras.map(({ index, value }) => [index, value]),
    );
    const positions = Array.from(
      { length: source.array.length },
      (_, position): SourceReading => {
        const templates = readStorageEntries(layouts, position).map(
          ({ node }) => node,
        );
        const first = templates[0];
        const child =
          first &&
          input.sources.get(
            input.resolveSourceSlot(
              [...source.path, position],
              first.id,
              source.slot,
            ),
          );
        return child
          ? bindChild(child, templates)
          : { kind: 'value', value: extras.get(position) };
      },
    );
    reading = { kind: 'array', positions };
  }
  const result = { reading, isStable };
  if (isStable) indexed.variants.set(key, result);
  return result;
}
