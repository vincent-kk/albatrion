import { LEAF } from '../../../../../constants/occurrenceKinds';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type { Form } from '../../../../../types/form';
import type { SelectionPlan } from '../../../../../types/selection';
import { readSelection } from '../../../../../utils/selections/readSelection';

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
  if (hasContainer && plan.anyDefault) return 'containerDefault';
  if (derived.length && plan.anyDefault) return 'derivedWithDefault';
  if (derived.length && hasContainer) return 'derivedContainer';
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
function readSelectedDeclaration(form: Form, id: number) {
  return readSelection(form, id)?.derived?.declaration ?? null;
}
