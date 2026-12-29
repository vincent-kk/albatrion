import type { Kind } from '../../../../../structures/contract/types/graphInput';
import {
  KIND_BITS,
  K_EVERY,
  K_NULL,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';

/**
 * Read the kinds of value that a field takes. Without a stated type nothing restricts the value: a leaf shows any value whole.
 * An object or a list shows no other value whole than null until one address can hold a container and another value.
 * @param kind - What the field is (`LEAF`, `OBJECT`, `ARRAY`); undefined for an address without a field.
 * @param kinds - The solved kinds.
 * @param isStated - Whether a type that applies states them.
 * @returns A bit set of the `K_*` constants.
 */
export function readAcceptedKinds(
  kind: number | undefined,
  kinds: readonly Kind[],
  isStated: boolean,
): number {
  const isContainer = kind === OBJECT || kind === ARRAY;
  if (!isStated && !isContainer) return K_EVERY;
  return kinds.reduce(
    (mask, name) => mask | KIND_BITS[name],
    isStated ? 0 : K_NULL,
  );
}
