import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

/**
 * Put the former list of a node back where the one it has now holds the same issues.
 * @param lists - The lists by node.
 * @param node - The node.
 * @param former - The list it had.
 * @returns Whether the lists are equal.
 */
export function restoreEqualList<Key, Issue>(lists: Map<Key, readonly Issue[]> | undefined, node: Key, former: readonly Issue[]): boolean {
  const isEqual = primitiveArrayEqual(former, lists?.get(node) ?? EMPTY_ARRAY);
  if (isEqual && former.length) lists?.set(node, former);
  return isEqual;
}
