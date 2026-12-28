import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';

/**
 * A recursive layout can install container defaults, but cannot apply a container formula.
 * @param units - The root and its compiled template units.
 * @returns Whether any unit has a rule this compilation cannot apply.
 */
export function hasUnsupportedReferenceRules(
  units: readonly CompileUnit[],
): boolean {
  return !units[0].graph.hasRecursiveLayout && units.some(({ graph }) =>
    graph.defaults.some((value, id) => value !== undefined && graph.kind[id] !== LEAF),
  );
}
