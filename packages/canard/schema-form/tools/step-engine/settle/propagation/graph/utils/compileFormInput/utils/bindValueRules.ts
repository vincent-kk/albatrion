import { ARRAY, LEAF, OBJECT } from '../../../../constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { FieldDraft } from '../../../../types/compiledForm';
import { orderContributionSettings } from '../../../../utils/selections/orderContributionSettings';
import type { ContributionInput, ExpressionInput } from '../../../../../types/engineContract/formInput';

/**
 * Select and install the value rules of a compiled field (MODEL 112).
 * @param unit - The template receiving the selected default or extent authority.
 * @param draft - The field and its facets.
 * @param id - The field's local coordinate.
 * @returns The selected expression, no formula, or the first refusal.
 */
export function bindValueRules(unit: CompileUnit, draft: FieldDraft, id: number): ExpressionInput | string | undefined {
  const { g } = unit;
  let fallback: ContributionInput | undefined;
  let derived: ExpressionInput | undefined;
  let formula: ContributionInput | undefined;
  const facets = unit.ungatedReferences && draft.facets.length > 1
    ? orderContributionSettings(draft.facets, input => input)
    : draft.facets;
  for (const facet of facets) {
    if (facet.default) fallback = facet;
    if (facet.derived && derived) return 'severalDerived';
    if (facet.derived) {
      derived = facet.derived.expression;
      formula = facet;
    }
  }
  const isLeaf = g.kind[id] === LEAF;
  const defaultValue = fallback?.default?.value;
  if (defaultValue !== undefined && !isLeaf && !unit.ungatedReferences) return 'containerDefault';
  if (defaultValue !== undefined && derived) return 'derivedWithDefault';
  if (derived && !isLeaf && !bindLayoutFormula(unit, id, formula!)) return 'derivedContainer';
  if (defaultValue !== undefined) {
    g.defaults[id] = defaultValue;
    (g.defaultFields ??= new Set()).add(id);
    if (unit.fixedInjections)
      (g.defaultDeclarations ??= new Map()).set(id, {
        schemaPath: fallback!.default!.schemaPath ?? `${fallback!.schemaPath}/default`, kind: 'default',
      });
  }
  return derived;
}

/** Record the authored authority of an ungated calculated container (MODEL 287). */
function bindLayoutFormula(unit: CompileUnit, id: number, formula: ContributionInput): boolean {
  const kind = unit.g.kind[id];
  if (!unit.ungatedReferences || (kind !== ARRAY && kind !== OBJECT)) return false;
  (unit.g.layoutFormulas ??= new Map()).set(id, formula);
  return true;
}
