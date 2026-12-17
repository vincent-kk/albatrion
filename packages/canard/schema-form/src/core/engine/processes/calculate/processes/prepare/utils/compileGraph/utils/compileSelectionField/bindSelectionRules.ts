import { LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { State } from '../../../../../../structures/state/types/state';
import type { SelectionPlan } from '../../../../../../structures/graph/types/selection';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import {
  REFUSAL_CONTAINER_DEFAULT,
  REFUSAL_DERIVED_CONTAINER,
  REFUSAL_DERIVED_WITH_DEFAULT,
} from '../../../../constants/compileRefusal';

/** Link prepared rule reads and enforce the limits on derived fields and defaults. */
export function bindSelectionRules(
  unit: CompileUnit,
  plan: SelectionPlan,
): string | undefined {
  const { graph } = unit;
  const derived = plan.contributions.flatMap(({ derived }) =>
    derived ? [derived] : [],
  );
  const hasContainer = plan.twins.some((twin) => graph.kind[twin] !== LEAF);
  if (hasContainer && plan.anyDefault) return REFUSAL_CONTAINER_DEFAULT;
  if (derived.length && plan.anyDefault) return REFUSAL_DERIVED_WITH_DEFAULT;
  if (derived.length && hasContainer) return REFUSAL_DERIVED_CONTAINER;
  for (const twin of plan.twins)
    if (derived.length) {
      graph.formula[twin] = () => undefined;
      (graph.equationDeclarations ??= new Map()).set(twin, readSelectedDeclaration);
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
