import {
  K_EVERY,
  K_NULL,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';

/**
 * Read the kinds of value that a field takes where no type that applies is stated: nothing restricts it, and a leaf shows any
 * value whole. An object or a list shows no other value whole than null until one address can hold a container and another
 * value.
 * @param kind - What the field is (`LEAF`, `OBJECT`, `ARRAY`); undefined for an address without a field.
 * @param mask - The implied kinds, a bit set of the `K_*` constants.
 * @returns A bit set of the same constants.
 */
export const readUnstatedKinds = (
  kind: number | undefined,
  mask: number,
): number => (kind === OBJECT || kind === ARRAY ? mask | K_NULL : K_EVERY);
