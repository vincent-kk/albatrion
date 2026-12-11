import { K_ARRAY, K_BOOLEAN, K_NULL, K_NUMBER, K_OBJECT, K_STRING } from '../../../../constants/acceptedKinds';
import type { FieldKindBits } from '../../../../types/fieldKinds';
import type { Kind } from '../../../../../types/engineContract/formInput';

const KIND_BITS: Readonly<Record<Kind, number>> = { string: K_STRING, number: K_NUMBER, integer: K_NUMBER, boolean: K_BOOLEAN, null: K_NULL, object: K_OBJECT, array: K_ARRAY };

/**
 * Read solved kinds as the node type of a plain field (MODEL 112): one non-null kind, an object or a scalar, a scalar
 * optionally with null. Refuses, by name, kinds outside the compiled scope.
 * @param kinds - The solved kinds.
 * @returns The kind bits, or the short name of the unsupported kinds.
 */
export function readKindBits(kinds: readonly Kind[]): FieldKindBits | string {
  let mask = 0;
  for (const kind of kinds) mask |= KIND_BITS[kind];
  const rest = mask & ~K_NULL || mask;
  if (rest === 0) return 'noType';
  if (rest & K_ARRAY) return 'array';
  if ((rest & (rest - 1)) !== 0) return 'union';
  const isObject = rest === K_OBJECT;
  if (isObject && mask !== rest) return 'nullableObject';
  return { mask, rest, isObject };
}
