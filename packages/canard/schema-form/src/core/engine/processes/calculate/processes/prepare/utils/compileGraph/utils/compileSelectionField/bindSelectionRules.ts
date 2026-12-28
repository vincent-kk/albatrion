import { LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { SelectionPlan } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { REFUSAL_DERIVED_CONTAINER } from '../../../../constants/compileRefusal';
import type { CompileUnit } from '../../../../types/compileUnit';
import { canWriteFormula } from '../canWriteFormula';

/** Link leaf rules and refuse a writing formula for a field that can be a container. */
export function bindSelectionRules(
  unit: CompileUnit,
  plan: SelectionPlan,
): string | undefined {
  const { graph } = unit;
  if (!plan.contributions.some(({ derived }) => derived)) return undefined;
  const hasContainer = plan.twins.some((twin) => graph.kind[twin] !== LEAF);
  if (hasContainer && plan.contributions.some(({ input }) => canWriteFormula(input)))
    return REFUSAL_DERIVED_CONTAINER;
  const reads = new Set<number>();
  for (const { derived, watch } of plan.contributions) {
    if (derived) for (const read of derived.reads) reads.add(read);
    if (watch) for (const read of watch) reads.add(read);
  }
  for (const twin of plan.twins) {
    if (graph.kind[twin] !== LEAF) continue;
    graph.formula[twin] = () => undefined;
    (graph.equationDeclarations ??= new Map()).set(
      twin,
      readSelectedDeclaration,
    );
    (graph.selectedRules ??= new Set()).add(twin);
    graph.reads[twin] = [...reads];
    unit.holders.push(graph.reads[twin]);
  }
  return undefined;
}

/** Read the declaration that the bound selection currently supplies to this occurrence. */
function readSelectedDeclaration(state: State, id: number) {
  return readSelection(state, id)?.derived?.declaration ?? null;
}
