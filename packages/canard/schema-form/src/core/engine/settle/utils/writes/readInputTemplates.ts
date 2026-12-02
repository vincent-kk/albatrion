import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import { isCanonicalArrayIndex } from '../../../utils/paths/isCanonicalArrayIndex';
import type { FieldPath } from '../../types/address';
import type { InputCopyState } from '../../types/inputCopyState';
import { readPathValue } from '../readings/readPathValue';
import { readContainerKind } from '../sources/readContainerKind';
import { readSourceAt } from '../sources/readSourceAt';
import { readWriteStrategy } from '../sources/readWriteStrategy';

/**
 * Read every authored candidate at a typed input address in declaration order.
 * @param root - Template from which the address is relative
 * @param path - Property names and array positions leading to the input
 * @param fromPointer - Whether canonical numeric names may also be array positions
 * @param state - Source bindings and solution when the write has a preceding reading
 * @returns Candidate layouts and the binding matching the write address
 */
export function readInputTemplates(
  root: BlueprintNode,
  path: FieldPath,
  fromPointer = false,
  state?: InputCopyState,
) {
  let templates: readonly BlueprintNode[] = [root];
  let source = state && readSourceAt(state.sources, root, []);
  for (const segment of path) {
    const isPosition = typeof segment === 'number';
    const index =
      isPosition || (fromPointer && isCanonicalArrayIndex(segment))
        ? Number(segment)
        : undefined;
    const parents = templates;
    const parent = parents[0];
    const token =
      !isPosition &&
      index !== undefined &&
      source &&
      parent &&
      state &&
      readContainerKind(
        parent,
        source,
        state.baseline,
        readPathValue(state.baseline.output, source.path),
      ) === 'array'
        ? index
        : segment;
    templates = templates.flatMap((node) => {
      node.materializeChildren?.();
      return [
        ...(isPosition
          ? []
          : node.childEntries.flatMap((entry) =>
              entry.name === segment ? [entry.node] : [],
            )),
        ...(index !== undefined && index < 2 ** 32 - 1
          ? getItemEntries(node, index).map((entry) => entry.node)
          : []),
      ];
    });
    source =
      state &&
      source &&
      templates[0] &&
      readWriteStrategy(source, state.baseline, parents) !== 'terminal'
        ? readSourceAt(
            state.sources,
            templates[0],
            [...source.path, token],
            source,
          )
        : undefined;
  }
  return { templates, source };
}
