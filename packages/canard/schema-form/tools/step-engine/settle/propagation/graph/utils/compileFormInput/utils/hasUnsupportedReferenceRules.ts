import { LEAF } from '../../../../constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Keep container-reaction refusals for finite forms outside the recursive lane.
 * @param units - The root and its compiled template units.
 * @returns Whether a container rule requires recursive-layout support absent from this form.
 */
export function hasUnsupportedReferenceRules(units: readonly CompileUnit[]): boolean {
  if (units[0].g.hasRecursiveLayout) return false;
  return units.some(({ g }) => g.layoutFormulas?.size || g.defaultDeclarations?.size && g.defaults.some((value, id) => value !== undefined && g.kind[id] !== LEAF));
}
