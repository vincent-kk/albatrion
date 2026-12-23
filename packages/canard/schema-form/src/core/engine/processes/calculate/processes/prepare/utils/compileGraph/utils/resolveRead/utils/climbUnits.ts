import type { CompileUnit } from '../../../../../types/compileUnit';

/**
 * Climb parents from a field, leaving a template through its array. Steps past the form's root stay at the root.
 * @param owner - The unit of the field.
 * @param steps - How many parents to climb.
 * @param host - The field.
 * @returns The unit and the occurrence reached.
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
    else break;
  return [owner, at];
}
