import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';

/**
 * Read every authored candidate at a typed input address in declaration order.
 * @param root - Template from which the address is relative
 * @param path - Property names and array positions leading to the input
 * @returns Candidate layouts for the input, or no layout for an untemplated address
 */
export function readInputTemplates(
  root: BlueprintNode,
  path: FieldPath,
): readonly BlueprintNode[] {
  let candidates: readonly BlueprintNode[] = [root];
  for (const segment of path) {
    candidates = candidates.flatMap((node) => {
      node.materializeChildren?.();
      return typeof segment === 'number'
        ? getItemEntries(node, segment).map((entry) => entry.node)
        : node.childEntries.flatMap(({ name, node: child }) =>
            name === segment ? [child] : [],
          );
    });
  }
  return candidates;
}
