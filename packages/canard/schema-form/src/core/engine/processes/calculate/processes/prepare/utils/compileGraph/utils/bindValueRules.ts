import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { REFUSAL_DERIVED_CONTAINER } from '../../../constants/compileRefusal';
import type { CompileUnit } from '../../../types/compileUnit';
import { canWriteFormula } from './canWriteFormula';
import { readLastFormula } from './readLastFormula';

/**
 * Select and install the value rules of a compiled field.
 * @param unit - The template receiving the selected default or extent authority.
 * @param facets - Selected contributions in single-value setting order.
 * @param id - The field's local coordinate.
 * @returns The selected formula's supplier, no formula, or the first refusal.
 */
export function bindValueRules(
  unit: CompileUnit,
  facets: readonly ContributionInput[],
  id: number,
): ContributionInput | string | undefined {
  const { graph } = unit;
  let fallback: ContributionInput | undefined;
  let hasFormula = false;
  for (const facet of facets) {
    if (facet.default) fallback = facet;
    if (facet.derived) hasFormula = true;
  }
  const formula = hasFormula ? readLastFormula(facets) : undefined;
  const defaultValue = fallback?.default?.value;
  if (defaultValue !== undefined) graph.defaults[id] = defaultValue;
  if (formula && graph.kind[id] !== LEAF) {
    if (!canWriteFormula(formula)) return undefined;
    if (!bindLayoutFormula(unit, id, formula)) return REFUSAL_DERIVED_CONTAINER;
  }
  return formula;
}

/** Record the authored authority of an ungated calculated container. */
function bindLayoutFormula(
  unit: CompileUnit,
  id: number,
  formula: ContributionInput,
): boolean {
  const kind = unit.graph.kind[id];
  if (!unit.ungatedReferences || (kind !== ARRAY && kind !== OBJECT))
    return false;
  (unit.graph.layoutFormulas ??= new Map()).set(id, formula);
  return true;
}
