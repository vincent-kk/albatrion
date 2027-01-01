import type { Climb, CompileUnit } from '../../../../../types/compileUnit';

/**
 * Climb parents from a field, out of a template through the place that uses it: from a row to its list, and from a recursive
 * property to the parent of the property (`CompileUnit.parentOccurrence`). A step past the form root has no target. What lies
 * outside of a template is climbed once for a distance, because the lists around a missing row all ask for it. Every template is
 * compiled before the first climb, so its users are known.
 * @param unit - The unit of the field; keeps where a climb out of it ends.
 * @param steps - How many parents to climb.
 * @param host - The field.
 */
export function climbUnits(
  unit: CompileUnit,
  steps: number,
  host: number,
): Climb {
  let at = host;
  let rest = steps;
  for (; rest > 0 && unit.graph.parent[at] >= 0; rest--)
    at = unit.graph.parent[at];
  if (rest === 0) return { owner: unit, at, hasLeftSharedTemplate: false };
  if (!unit.parent) return { owner: unit, at: -1, hasLeftSharedTemplate: false };
  const climbs = (unit.climbs ??= new Map());
  const met = climbs.get(rest);
  if (met) return met;
  const above = climbUnits(unit.parent, rest - 1, unit.parentOccurrence);
  const isRepeated = unit.users !== undefined || unit.isPropertyRegion === true;
  const climb = {
    ...above,
    hasLeftSharedTemplate: above.hasLeftSharedTemplate || isRepeated,
  };
  climbs.set(rest, climb);
  return climb;
}
