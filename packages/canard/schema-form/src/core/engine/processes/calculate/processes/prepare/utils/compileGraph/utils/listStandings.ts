import type { SelectionContribution } from '../../../../../structures/graph/types/selection';
import type { RootStanding } from '../../../../../structures/graph/types/relation';
import { readRootAddress } from '../../../../../structures/contract/utils/declarations/readRootAddress';
import type { CompileUnit } from '../../../types/compileUnit';
import { findStanding } from './findStanding';

/**
 * List where the contributions of an address stand in a template.
 * @param unit - The template.
 * @param parent - The field that holds the address, or -1 for the root of the template.
 * @param contributions - The contributions, in the order they have where the template was compiled.
 */
export const listStandings = (
  unit: CompileUnit,
  parent: number,
  contributions: readonly Pick<SelectionContribution, 'edge' | 'input'>[],
): readonly RootStanding[] => {
  const { owners = [], referredRoots } = unit;
  return contributions.map(({ edge, input }, position) => {
    // An alternative and a piece can bring one reference, and only one of them gives settings.
    const referred =
      parent < 0 && input.isBareReference
        ? referredRoots?.get(readRootAddress(owners.indexOf(edge), input))
        : undefined;
    return {
      ...(referred === undefined
        ? findStanding(unit, { parent, edge }, input)
        : { root: referred, rank: [], depths: [] }),
      position,
    };
  });
};
