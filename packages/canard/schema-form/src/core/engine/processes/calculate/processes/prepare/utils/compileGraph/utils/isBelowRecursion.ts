import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Tell whether a template repeats below itself or lies below one that does. Places that share a template need not lie in
 * its line of parents, so every unit that uses it is followed.
 * @param unit - The template, after every template is opened.
 * @param visited - The units met so far: true while the way to one is still open, which closes a cycle.
 */
export function isBelowRecursion(
  unit: CompileUnit,
  visited: Map<CompileUnit, boolean> = new Map(),
): boolean {
  if (unit.isPropertyRegion) return true;
  const isOpen = visited.get(unit);
  if (isOpen !== undefined) return isOpen;
  visited.set(unit, true);
  const { parent, users = [] } = unit;
  const isBelow = (parent ? [parent, ...users] : users).some((user) =>
    isBelowRecursion(user, visited),
  );
  visited.set(unit, false);
  return isBelow;
}
