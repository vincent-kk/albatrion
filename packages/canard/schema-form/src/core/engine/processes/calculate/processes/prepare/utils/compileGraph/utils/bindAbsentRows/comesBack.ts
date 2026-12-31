import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Tell whether a template lies below itself.
 * @param template - The template, after every template is opened.
 * @param known - The answers so far; gains this one.
 */
export function comesBack(
  template: CompileUnit,
  known: Map<CompileUnit, boolean>,
): boolean {
  const knownAnswer = known.get(template);
  if (knownAnswer !== undefined) return knownAnswer;
  const seen = new Set<CompileUnit>();
  const pending = [template];
  for (let unit = pending.pop(); unit; unit = pending.pop())
    for (const place of unit.places ?? [])
      if (!seen.has(place.template)) {
        seen.add(place.template);
        pending.push(place.template);
      }
  const isRecursive = seen.has(template);
  known.set(template, isRecursive);
  return isRecursive;
}
