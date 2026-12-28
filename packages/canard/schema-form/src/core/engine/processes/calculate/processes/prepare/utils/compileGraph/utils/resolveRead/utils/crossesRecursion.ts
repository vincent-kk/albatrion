import type { CompileUnit } from '../../../../../types/compileUnit';

/**
 * Test whether a relative read leaves a reusable unit on its way to the owning graph.
 * @param unit - The reader's template.
 * @param owner - The enclosing template reached on the first compilation path.
 * @returns Whether the actual parent path can differ between instances.
 */
export function crossesRecursion(unit: CompileUnit, owner: CompileUnit): boolean {
  for (let current = unit; current !== owner; current = current.parent!)
    if (current.isRecursive || current.isPropertyRegion) return true;
  return false;
}
