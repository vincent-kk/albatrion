import { LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { SelectionPlan } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { REFUSAL_DERIVED_CONTAINER } from '../../../../constants/compileRefusal';
import type { CompileUnit } from '../../../../types/compileUnit';
import { canWriteFormula } from '../canWriteFormula';

/** Link prepared rule reads and refuse a formula for a field that can be a container. */
export function bindSelectionRules(
  unit: CompileUnit,
  plan: SelectionPlan,
): string | undefined {
  const { graph } = unit;
  const derived = plan.contributions.flatMap(({ derived }) =>
    derived ? [derived] : [],
  );
  const hasContainer = plan.twins.some((twin) => graph.kind[twin] !== LEAF);
  if (derived.length && hasContainer)
    return plan.contributions.some(({ input }) => canWriteFormula(input))
      ? REFUSAL_DERIVED_CONTAINER
      : undefined;
  for (const twin of plan.twins)
    if (derived.length) {
      graph.formula[twin] = () => undefined;
      (graph.equationDeclarations ??= new Map()).set(
        twin,
        readSelectedDeclaration,
      );
      (graph.selectedRules ??= new Set()).add(twin);
      graph.reads[twin] = [...new Set(derived.flatMap(({ reads }) => reads))];
      unit.holders.push(graph.reads[twin]);
    }
  return undefined;
}

/** Read the declaration that the bound selection currently supplies to this occurrence. */
function readSelectedDeclaration(state: State, id: number) {
  return readSelection(state, id)?.derived?.declaration ?? null;
}
