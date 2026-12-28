import type { CompileUnit } from '../../../../../types/compileUnit';

/**
 * Climb parents from a field, leaving a template through its array. A step past the form root has no target.
 * @param owner - The unit of the field.
 * @param steps - How many parents to climb.
 * @param host - The field.
 * @returns The unit and the occurrence reached, or -1 above the root.
 */
export function climbUnits(
  owner: CompileUnit,
  steps: number,
  host: number,
): [CompileUnit, number] {
  let at = host;
  for (let index = 0; index < steps; index++)
    if (owner.graph.parent[at] >= 0) at = owner.graph.parent[at];
    else if (owner.parent) [owner, at] = [owner.parent, owner.array];
    else return [owner, -1];
  return [owner, at];
}
