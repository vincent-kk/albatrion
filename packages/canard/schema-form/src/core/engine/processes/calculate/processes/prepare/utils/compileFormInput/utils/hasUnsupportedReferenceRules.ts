import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Keep container-reaction refusals for finite forms outside the recursive lane.
 * @param units - The root and its compiled template units.
 * @returns Whether a container rule requires recursive-layout support absent from this form.
 */
export function hasUnsupportedReferenceRules(
  units: readonly CompileUnit[],
): boolean {
  if (units[0].graph.hasRecursiveLayout) return false;
  return units.some(
    ({ graph }) =>
      graph.layoutFormulas?.size ||
      (graph.defaultDeclarations?.size &&
        graph.defaults.some(
          (value, id) => value !== undefined && graph.kind[id] !== LEAF,
        )),
  );
}
