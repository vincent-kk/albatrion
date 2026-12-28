import type { CompileUnit } from '../../../../types/compileUnit';
import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import { bindDirectGate } from '../bindDirectGate';
import { bindFieldRules } from '../bindFieldRules';
import { bindPlaceAnswers } from '../bindTemplateRoot/bindPlaceAnswers';
import { bindSelectionPlan } from '../compileSelectionField/bindSelectionPlan';

/**
 * Bind each field rule and resolve its external placeholders after the unit count is final.
 * @param unit - The graph unit whose declarations and reads are being bound.
 * @param contextSlot - The occurrence of context in the root unit.
 * @returns The facts by field or the first refused rule.
 */
export function bindUnitRules(
  unit: CompileUnit,
  contextSlot: number,
): FieldFacts[] | string {
  const fields: FieldFacts[] = [];
  for (let id = 0; id < unit.drafts.length; id++) {
    const draft = unit.drafts[id];
    // The graph that holds a recursive property binds its rules.
    const isHeldAbove = id === 0 && unit.isPropertyRegion;
    if (isHeldAbove || unit.selectionCandidates?.has(unit.graph.slot[id])) {
      fields.push({
        ...draft,
        flagCells: { visible: -1, readOnly: -1, disabled: -1 },
        isDerived: false,
      });
      continue;
    }
    const refusal = unit.directGates
      ? bindDirectGate(unit, draft, id, contextSlot)
      : undefined;
    if (refusal) return refusal;
    const facts = bindFieldRules(unit, draft, id, contextSlot);
    if (typeof facts === 'string') return facts;
    fields.push(facts);
  }
  for (const [id, candidates] of unit.selectionCandidates ?? []) {
    const refusal = bindSelectionPlan(unit, id, candidates, contextSlot);
    if (refusal) return refusal;
  }
  return bindPlaceAnswers(unit, contextSlot) ?? fields;
}
