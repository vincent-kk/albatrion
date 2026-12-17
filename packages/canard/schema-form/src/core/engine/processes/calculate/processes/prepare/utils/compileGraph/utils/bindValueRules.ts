import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type {
  ContributionInput,
  ExpressionInput,
} from '../../../../../structures/contract/types/graphInput';
import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import type { FieldDraft } from '../../../../../structures/graph/types/compiledGraph';
import { orderReferenceSettings } from '../../../../../../../foundations/utils/selection/orderReferenceSettings';
import {
  REFUSAL_CONTAINER_DEFAULT,
  REFUSAL_DERIVED_CONTAINER,
  REFUSAL_DERIVED_WITH_DEFAULT,
} from '../../../constants/compileRefusal';

/**
 * Select and install the value rules of a compiled field (MODEL 112).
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
  if (defaultValue !== undefined && derived) return REFUSAL_DERIVED_WITH_DEFAULT;
  if (derived && !isLeaf && !bindLayoutFormula(unit, id, formula!))
    return REFUSAL_DERIVED_CONTAINER;
  if (defaultValue !== undefined) {
    graph.defaults[id] = defaultValue;
    (graph.defaultFields ??= new Set()).add(id);
    if (unit.fixedInjections)
      (graph.defaultDeclarations ??= new Map()).set(id, {
        schemaPath:
          fallback!.default!.schemaPath ?? `${fallback!.schemaPath}/default`,
        kind: CONTROL_KEY.default,
      });
  }
  return derived;
}

/** Record the authored authority of an ungated calculated container (MODEL 287). */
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
