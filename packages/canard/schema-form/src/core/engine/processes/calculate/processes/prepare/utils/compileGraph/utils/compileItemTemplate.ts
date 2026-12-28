import { orderReferenceSettings } from '../../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit, PendingTemplate } from '../../../types/compileUnit';
import { canWriteFormula } from './canWriteFormula';
import { compileField } from './compileField';
import { openTemplate } from './openTemplate';
import { readLastFormula } from './readLastFormula';
import { selectFacets } from './selectFacets';

/**
 * Compile the rows a list has at one position, once for all positions that ask their place the same.
 * @param unit - The unit that holds the list; gains what it has to answer.
 * @param id - The list.
 * @param candidates - The edges that offer the row.
 * @param units - Compilation order, with the root first; gains a new template.
 * @param pending - Collects the lists and regions below a new template.
 * @param into - Gains the template of the row.
 * @param position - The tuple position, or the number of them for the repeated item.
 * @returns The first unsupported feature, or undefined: a formula cannot write a whole row.
 */
export function compileItemTemplate(
  unit: CompileUnit,
  id: number,
  candidates: readonly EdgeInput[],
  units: CompileUnit[],
  pending: PendingTemplate[],
  into: CompileUnit[],
  position: number,
): string | undefined {
  if (
    candidates.some(({ contributions }) => {
      if (!contributions.some(canWriteFormula)) return false;
      if (contributions.some(({ gates }) => gates.length)) return true;
      const settings = orderReferenceSettings(
        selectFacets(contributions),
        (input) => input.referencePriority,
      );
      return canWriteFormula(readLastFormula(settings));
    })
  )
    return 'derivedItemRoot';
  const { template, owners } = openTemplate(
    unit,
    { id, position, candidates, name: 'row' },
    units,
  );
  into.push(template);
  return (
    owners &&
    compileField(template, owners[0], -1, undefined, pending, owners)
  );
}
