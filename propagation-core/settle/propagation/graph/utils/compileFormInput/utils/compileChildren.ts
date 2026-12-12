import type { CompileUnit, PendingArray } from '../../../../types/compileUnit';
import type { EdgeInput } from '../../../../../types/engineContract/formInput';

/**
 * Compile the children of an object field in layout order (MODEL 84: one field per address). Refuses an array layout
 * under an object and two edges of one name.
 * @param unit - The unit being compiled.
 * @param edge - The object field's edge.
 * @param id - The object field's occurrence.
 * @param required - The names the object field requires.
 * @param pending - Collects the array fields whose templates are still to compile.
 * @param compileChild - Compiles one child and its subtree (`compileField`, passed in so the two files import one way).
 * @returns The short name of the first unsupported feature below, or undefined.
 */
export function compileChildren(unit: CompileUnit, edge: EdgeInput, id: number, required: readonly string[], pending: PendingArray[],
  compileChild: (unit: CompileUnit, edge: EdgeInput, parent: number, required: readonly string[], pending: PendingArray[]) => string | undefined): string | undefined {
  const layout = edge.layout();
  if (layout.prefix.length || layout.items) return 'array';
  for (const child of layout.properties) {
    if (unit.g.childByKey[id]!.has(String(child.name))) return 'severalBindings';
    const feature = compileChild(unit, child, id, required, pending);
    if (feature !== undefined) return feature;
  }
  return undefined;
}
