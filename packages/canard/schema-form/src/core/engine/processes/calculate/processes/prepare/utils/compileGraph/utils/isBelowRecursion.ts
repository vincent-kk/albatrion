import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Tell whether a template repeats below itself or lies below one that does. Places that share a template need not lie in
 * its line of parents, so every unit that uses it is followed.
 * @param unit - The template, after every template is opened.
 * @param visited - The answers so far, for a caller that asks about several units. It is true while the way to a unit is
 *   still open, which closes a cycle.
 */
export function isBelowRecursion(
  unit: CompileUnit,
  visited: Map<CompileUnit, boolean> = new Map(),
): boolean {
  if (unit.isPropertyRegion) return true;
  const known = visited.get(unit);
  if (known !== undefined) return known;
  visited.set(unit, true);
  const { parent, users = [] } = unit;
  const isBelow = (parent ? [parent, ...users] : users).some((user) =>
    isBelowRecursion(user, visited),
  );
  visited.set(unit, isBelow);
  return isBelow;
}
