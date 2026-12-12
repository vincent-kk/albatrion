import { K_ARRAY, K_NULL, K_OBJECT, KIND_BITS } from '../../../../../utils/kinds/kindBits';
import type { FieldKindBits } from '../../../../types/fieldKinds';
import type { Kind } from '../../../../../types/engineContract/formInput';

/**
 * Read solved kinds as the node type of a field (MODEL 112): one non-null kind, an object, an array or a scalar, a
 * scalar optionally with null. Refuses, by name, kinds outside the compiled scope.
 * @param kinds - The solved kinds.
 * @returns The kind bits, or the short name of the unsupported kinds.
 */
export function readKindBits(kinds: readonly Kind[]): FieldKindBits | string {
  let mask = 0;
  for (const kind of kinds) mask |= KIND_BITS[kind];
  const rest = mask & ~K_NULL || mask;
  if (rest === 0) return 'noType';
  if ((rest & (rest - 1)) !== 0) return rest & K_ARRAY ? 'array' : 'union';
  if (rest === K_ARRAY && mask !== rest) return 'nullableArray';
  const isObject = rest === K_OBJECT;
  if (isObject && mask !== rest) return 'nullableObject';
  return { mask, rest, isObject };
}
