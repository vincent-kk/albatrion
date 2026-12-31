import type { CompileUnit } from '../../../../types/compileUnit';
import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import { bindDirectGate } from '../bindDirectGate';
import { bindFieldRules } from '../bindFieldRules';
import { bindPlaceAnswers } from '../bindTemplateRoot/bindPlaceAnswers';
import { bindWalk } from '../standings/bindWalk';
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
    if (draft.selections[0].gates.length > 0)
      bindDirectGate(unit, draft, id, contextSlot);
    const facts = bindFieldRules(unit, draft, id, contextSlot);
    if (typeof facts === 'string') return facts;
    fields.push(facts);
  }
  // A field stands before those below it, whose order asks for the ways of its declarations.
  const walked = [
    ...(unit.selectionCandidates?.keys() ?? []),
    ...(unit.movableFields ?? []),
  ].sort((left, right) => left - right);
  for (const id of walked) {
    const candidates = unit.selectionCandidates?.get(id);
    if (candidates) {
      const refusal = bindSelectionPlan(unit, id, candidates, contextSlot);
      if (refusal) return refusal;
      continue;
    }
    const { edge, selections } = unit.drafts[id];
    bindWalk(
      unit,
      id,
      selections.map((input) => ({ edge, input, guards: [] })),
      contextSlot,
    );
  }
  bindPlaceAnswers(unit, contextSlot);
  return fields;
}
