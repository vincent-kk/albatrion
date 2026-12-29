import { orderReferenceSettings } from '../../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { canWriteFormula } from './canWriteFormula';
import { readLastFormula } from './readLastFormula';
import { selectFacets } from './selectFacets';

/**
 * Tell whether a formula can ever write at an address. An empty text as the last formula switches off those before it, but
 * only where nothing decides which formula is the last one.
 * @param contributions - Every declaration of the address, in total order.
 * @param isFixed - Whether all of them always apply, in this order.
 * @returns True when the last formula writes, or, where that can change, when any does.
 */
export function mayWriteFormula(
  contributions: readonly ContributionInput[],
  isFixed: boolean,
): boolean {
  if (!contributions.some(canWriteFormula)) return false;
  if (!isFixed) return true;
  const settings = orderReferenceSettings(
    selectFacets(contributions),
    (input) => input.referencePriority,
  );
  return canWriteFormula(readLastFormula(settings));
}
