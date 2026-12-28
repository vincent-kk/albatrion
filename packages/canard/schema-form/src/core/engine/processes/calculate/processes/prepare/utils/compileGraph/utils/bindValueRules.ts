import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type {
  ContributionInput,
  ExpressionInput,
} from '../../../../../structures/contract/types/graphInput';
import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { REFUSAL_DERIVED_CONTAINER } from '../../../constants/compileRefusal';
import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Select and install the value rules of a compiled field.
 * @param unit - The template receiving the selected default or extent authority.
 * @param facets - Selected contributions in single-value setting order.
 * @param id - The field's local coordinate.
 * @returns The selected expression, no formula, or the first refusal.
 */
export function bindValueRules(
  unit: CompileUnit,
  facets: readonly ContributionInput[],
  id: number,
): ExpressionInput | string | undefined {
  const { graph } = unit;
  let fallback: ContributionInput | undefined;
  let formula: ContributionInput | undefined;
  for (const facet of facets) {
    if (facet.default) fallback = facet;
    if (CONTROL_KEY.derived in facet) formula = facet;
  }
  const derived = formula?.derived?.expression;
  const isLeaf = graph.kind[id] === LEAF;
  const defaultValue = fallback?.default?.value;
  if (formula?.derived && !isLeaf && !bindLayoutFormula(unit, id, formula))
    return REFUSAL_DERIVED_CONTAINER;
  if (defaultValue !== undefined) graph.defaults[id] = defaultValue;
  return derived;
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
