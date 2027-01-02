import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { assertExpandable } from './assertExpandable';
import { readContributionFeature } from './readContributionFeature';

/**
 * Name the first unsupported feature of a binding.
 * @param unit - The unit the field is compiled in.
 * @param edge - The binding and its ordered authored facets.
 * @param parent - The local parent occurrence.
 * @param isPropertyShell - Whether this field leaves its children to a region.
 * @param isTerminal - Whether one input edits the field whole, whatever applies there (`isFixedTerminal`).
 * @returns The first refusal, or undefined when all facets are admitted.
 */
export function readBindingFeature(unit: CompileUnit, edge: EdgeInput, parent: number, isPropertyShell: boolean, isTerminal: boolean): string | undefined {
  if (!isPropertyShell) assertExpandable(unit, parent, edge);
  for (const contribution of edge.contributions) {
    const feature = readContributionFeature(contribution, isTerminal);
    if (feature !== undefined) return feature;
  }
  return undefined;
}
