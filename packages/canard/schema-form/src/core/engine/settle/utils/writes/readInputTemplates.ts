import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import { isCanonicalArrayIndex } from '../../../utils/paths/isCanonicalArrayIndex';
import type { FieldPath } from '../../types/address';

/**
 * Read every authored candidate at a typed input address in declaration order.
 * @param root - Template from which the address is relative
 * @param path - Property names and array positions leading to the input
 * @param fromPointer - Whether canonical numeric names may also be array positions
 * @returns Candidate layouts for the input, or no layout for an untemplated address
 */
export function readInputTemplates(
  root: BlueprintNode,
  path: FieldPath,
  fromPointer = false,
): readonly BlueprintNode[] {
  let candidates: readonly BlueprintNode[] = [root];
  for (const segment of path) {
    const isPosition = typeof segment === 'number';
    const index =
      isPosition || (fromPointer && isCanonicalArrayIndex(segment))
        ? Number(segment)
        : undefined;
    candidates = candidates.flatMap((node) => {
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
  return candidates;
}
