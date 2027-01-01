import type { Kind } from '../../types/graphInput';
import { KIND_BITS, K_ARRAY, K_NULL, K_OBJECT } from './kindBits';

/**
 * Tell whether a node has more than one place (`listNodeKinds`): it can be an object, a list and a value without children, and names two
 * of them or more.
 * @param kinds - The kinds of the node.
 * @returns False for the kinds of a sole place, with or without null.
 */
export function hasSeveralPlaces(kinds: readonly Kind[]): boolean {
  if (kinds.length < 2) return false;
  const mask = kinds.reduce((bits, kind) => bits | KIND_BITS[kind], 0) & ~K_NULL;
  const containers = mask & (K_OBJECT | K_ARRAY);
  return containers !== 0 && (mask !== containers || containers === (K_OBJECT | K_ARRAY));
}
