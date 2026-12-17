import { getItemEntries } from '../../../../../../structures/blueprint';
import type { BlueprintNode } from '../../../../../../structures/blueprint';
import { isCanonicalArrayIndex } from '../../../../../../foundations/utils/paths/isCanonicalArrayIndex';
import type { FieldPath } from '../../types/address';

/**
 * Read every authored candidate at a typed input address in declaration order.
 * @param root - Template from which the address is relative
 * @param path - Property names and array positions leading to the input
 * @param fromPointer - Whether canonical numeric names may also be array positions
 * @returns Candidate layouts matching the write address
 */
export function readInputTemplates(
  root: BlueprintNode,
  path: FieldPath,
  fromPointer = false,
) {
  let templates: readonly BlueprintNode[] = [root];
  for (const segment of path) {
    const isPosition = typeof segment === 'number';
    const index =
      isPosition || (fromPointer && isCanonicalArrayIndex(segment))
        ? Number(segment)
        : undefined;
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

  }
  return templates;
}
