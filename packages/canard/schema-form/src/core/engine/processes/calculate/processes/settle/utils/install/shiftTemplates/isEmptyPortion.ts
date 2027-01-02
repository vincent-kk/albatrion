import type { Portion } from '../../../../../structures/state/types/portion';

/**
 * Tell whether an address of a moving row holds nothing.
 * @param portion - What the address holds.
 * @returns Whether there is no value in it.
 */
export function isEmptyPortion(portion: Portion): boolean {
  return portion.kind === 'whole' && portion.value === undefined;
}
