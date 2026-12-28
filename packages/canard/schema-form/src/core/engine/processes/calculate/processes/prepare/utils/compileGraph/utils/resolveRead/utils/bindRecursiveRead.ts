import type { RecursiveRead } from '../../../../../../../structures/graph/types/recursiveRead';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { resolveRelativeCells } from './resolveRelativeCells';

/**
 * Reserve a runtime binding for a read through a recursive region.
 * @param unit - The reader's template and its enclosing units.
 * @param binding - The authored argument and its local host.
 * @returns The placeholder rewritten once the template count is final.
 */
export function bindRecursiveRead(
  unit: CompileUnit,
  binding: RecursiveRead,
): number {
  const { compilation, graph } = unit;
  compilation.root.graph.hasRecursiveReads = true;
  const index = graph.externals.push(-1) - 1;
  const cellsByOrigin = resolveRelativeCells(unit, binding);
  (graph.recursiveReads ??= new Map()).set(
    index,
    cellsByOrigin ? { ...binding, cellsByOrigin } : binding,
  );
  return -index - 2;
}
