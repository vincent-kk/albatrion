import type { Kind } from '../../../contract/types/graphInput';
import { K_ARRAY, K_BOOLEAN, K_NULL, K_NUMBER, K_OBJECT, K_STRING, KIND_BITS } from '../../../contract/utils/kinds/kindBits';
import { NT_ARRAY, NT_BOOLEAN, NT_NULL, NT_NUMBER, NT_OBJECT, NT_STRING, NT_UNION } from '../../../graph/constants/nodeTypes';

const types: Readonly<Record<number, number>> = {
  [K_STRING]: NT_STRING, [K_NUMBER]: NT_NUMBER, [K_BOOLEAN]: NT_BOOLEAN,
  [K_NULL]: NT_NULL, [K_OBJECT]: NT_OBJECT, [K_ARRAY]: NT_ARRAY,
};

/**
 * Read the owner type from the first typed facet's kinds (MODEL 84, 112).
 * @param kinds - The first typed facet's kinds or the address's static kinds.
 * @returns The node type's coordinate.
 */
export function readSelectedType(kinds: readonly Kind[]): number {
  const mask = kinds.reduce((bits, kind) => bits | KIND_BITS[kind], 0);
  return types[mask & ~K_NULL || mask] ?? NT_UNION;
}
