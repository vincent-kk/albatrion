import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { REFUSAL_RECURSIVE_REFERENCE } from '../../../constants/compileRefusal';
import { isReferenceEdge } from './isReferenceEdge';
import { readContributionFeature } from './readContributionFeature';

/**
 * Apply the current whole-form admission rules to a binding.
 * @param unit - The pass compiling this field.
 * @param edge - The binding and its ordered authored facets.
 * @param parent - The local parent occurrence.
 * @param isPropertyShell - Whether this field leaves its children to a region.
 * @returns The first refusal, or undefined when all facets are admitted.
 */
export function readBindingFeature(unit: CompileUnit, edge: EdgeInput, parent: number, isPropertyShell: boolean): string | undefined {
  if (!isPropertyShell && isReferenceEdge(unit, parent, edge)) return REFUSAL_RECURSIVE_REFERENCE;
  for (const contribution of edge.contributions) {
    const feature = readContributionFeature(contribution, unit.directGates, unit.fixedInjections, unit.ungatedReferences && edge.holder !== undefined);
    if (feature !== undefined) return feature;
  }
  return undefined;
}
