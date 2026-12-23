import type {
  SelectedFacts,
  SelectionContribution,
} from '../../../../../../structures/graph/types/selection';
import { readSelectedRules } from '../../../../../../structures/state/utils/selections/readSelectedRules';
import { selectFacets } from '../selectFacets';

/**
 * Read the output options the first conditions of a load see at an address: those of every fixed declaration, whether or
 * not its `controls.active` will hold. A declaration whose condition reads what its own option shows then keeps itself,
 * where starting without it would drop it for good.
 * @param contributions - Every contribution to the address, in author order.
 * @returns The options.
 */
export function readLoadingOutput(
  contributions: readonly SelectionContribution[],
): Pick<SelectedFacts, 'omitEmpty' | 'omitTrailingEmpty'> {
  const fixed = contributions.filter(({ input }) => input.isFixed);
  const facets = new Set(selectFacets(fixed.map(({ input }) => input)));
  const { omitEmpty, omitTrailingEmpty } = readSelectedRules(fixed, facets);
  return { omitEmpty, omitTrailingEmpty };
}
