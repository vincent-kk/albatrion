import { orderReferenceSettings } from '../../../../../../../foundations/utils/selection/orderReferenceSettings';
import type {
  ContributionInput,
  ExpressionInput,
} from '../../../../../structures/contract/types/graphInput';
import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FieldDraft } from '../../../../../structures/graph/types/compiledGraph';
import {
  REFUSAL_CONTAINER_DEFAULT,
  REFUSAL_DERIVED_CONTAINER,
} from '../../../constants/compileRefusal';
import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Select and install the value rules of a compiled field.
 * @param unit - The template receiving the selected default or extent authority.
 * @param draft - The field and its facets.
 * @param id - The field's local coordinate.
 * @returns The selected expression, no formula, or the first refusal.
 */
export function bindValueRules(
  unit: CompileUnit,
  draft: FieldDraft,
  id: number,
): ExpressionInput | string | undefined {
  const { graph } = unit;
  let fallback: ContributionInput | undefined;
  let derived: ExpressionInput | undefined;
  let formula: ContributionInput | undefined;
  const facets =
    unit.ungatedReferences && draft.facets.length > 1
      ? orderReferenceSettings(draft.facets, (input) => input.referencePriority)
      : draft.facets;
  for (const facet of facets) {
    if (facet.default) fallback = facet;
    if (facet.derived && derived) return 'severalDerived';
    if (facet.derived) {
      derived = facet.derived.expression;
      formula = facet;
    }
  }
  const isLeaf = graph.kind[id] === LEAF;
  const defaultValue = fallback?.default?.value;
  if (defaultValue !== undefined && !isLeaf && !unit.ungatedReferences)
    return REFUSAL_CONTAINER_DEFAULT;
  if (derived && !isLeaf && !bindLayoutFormula(unit, id, formula!))
    return REFUSAL_DERIVED_CONTAINER;
  if (defaultValue !== undefined) {
    graph.defaults[id] = defaultValue;
    (graph.defaultFields ??= new Set()).add(id);
  }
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
