import { LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { SelectionPlan } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { canWriteFormula } from '../../../../../../structures/contract/utils/declarations/canWriteFormula';
import { REFUSAL_DERIVED_CONTAINER } from '../../../../constants/compileRefusal';
import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Link the formula of the leaf types of an address to what it waits for, and refuse one that can write where the address can
 * be a container.
 * @param unit - The graph being compiled.
 * @param plan - The address.
 * @param isFixed - Whether every declaration always applies in one order. The formula and the watch list are those of the first
 *   selection then, and the inputs of the ones they replace wake nothing.
 * @returns The refusal, or undefined.
 */
export function bindSelectionRules(
  unit: CompileUnit,
  plan: SelectionPlan,
  isFixed: boolean,
): string | undefined {
  const { graph } = unit;
  if (!plan.contributions.some(({ derived }) => derived)) return undefined;
  // A blank formula switches off those before it only where nothing decides which formula is the last one.
  const mayWrite = isFixed
    ? plan.initial.isDerived
    : plan.contributions.some(({ input }) => canWriteFormula(input));
  const hasContainer = plan.twins.some((twin) => graph.kind[twin] !== LEAF);
  if (hasContainer && mayWrite) return REFUSAL_DERIVED_CONTAINER;
  const reads = new Set<number>();
  if (mayWrite)
    for (const { derived, watch } of isFixed ? [plan.initial] : plan.contributions) {
      if (derived) for (const read of derived.reads) reads.add(read);
      if (watch) for (const read of watch.reads) reads.add(read);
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
