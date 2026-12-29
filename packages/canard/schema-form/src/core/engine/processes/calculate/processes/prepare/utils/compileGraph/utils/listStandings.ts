import type { SelectionContribution } from '../../../../../structures/graph/types/selection';
import type { RootStanding } from '../../../../../structures/graph/types/relation';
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
  const { referredRoots } = unit;
  return contributions.map(({ edge, input }, position) => {
    const referred =
      parent < 0 && input.isBareReference
        ? referredRoots?.get(input.schemaPath)
        : undefined;
    return {
      ...(referred === undefined
        ? findStanding(unit, { parent, edge }, input)
        : { root: referred, rank: [], depths: [] }),
      position,
    };
  });
};
