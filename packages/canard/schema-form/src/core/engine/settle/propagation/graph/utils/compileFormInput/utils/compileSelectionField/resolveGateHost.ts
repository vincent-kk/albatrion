import type { CompileUnit } from '../../../../../types/compileUnit';

/**
 * Resolve a condition's host from its target, including climbs out of an item template.
 * @param unit - The target field's graph.
 * @param field - The target's local coordinate.
 * @param steps - The number of parent steps to the host.
 * @returns The host's graph and local coordinate, or undefined beyond the root.
 */
export function resolveGateHost(
  unit: CompileUnit,
  field: number,
  steps: number,
): [CompileUnit, number] | undefined {
  for (let index = 0; index < steps; index++) {
    const parent = unit.graph.parent[field];
    if (parent >= 0) field = parent;
    else if (unit.parent) [unit, field] = [unit.parent, unit.array];
    else return undefined;
  }
  return [unit, field];
}
