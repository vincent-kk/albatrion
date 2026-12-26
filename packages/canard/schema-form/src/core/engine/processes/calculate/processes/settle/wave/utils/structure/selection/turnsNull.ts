import { K_NULL } from '../../../../../../structures/contract/utils/kinds/kindBits';
import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';

/**
 * Tell whether a selection change starts or stops accepting null.
 * @param before - Facts before the selection changed.
 * @param after - Facts after it changed.
 * @returns Whether exactly one of them accepts null.
 */
export function turnsNull(
  before: SelectedFacts,
  after: SelectedFacts,
): boolean {
  return ((before.accept ^ after.accept) & K_NULL) !== 0;
}
