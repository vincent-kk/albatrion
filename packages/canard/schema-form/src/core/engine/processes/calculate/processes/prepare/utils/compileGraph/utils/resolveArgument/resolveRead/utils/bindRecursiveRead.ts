import type { RecursiveRead } from '../../../../../../../../structures/graph/types/recursiveRead';
import type { CompileUnit } from '../../../../../../types/compileUnit';
import { resolveRelativeTargets } from './resolveRelativeTargets';

/**
 * Reserve a runtime binding for a read through a recursive region.
 * @param unit - The reader's template and its enclosing units.
 * @param argument - The authored argument and its local host.
 * @param contextSlot - The occurrence of the whole form context in the graph of the form.
 * @returns The placeholder rewritten once the template count is final.
 */
export function bindRecursiveRead(
  unit: CompileUnit,
  argument: Omit<RecursiveRead, 'targetsByOrigin'>,
  contextSlot: number,
): number {
  const { graph } = unit;
  const index = graph.externals.push(-1) - 1;
  (graph.recursiveReads ??= new Map()).set(index, {
    ...argument,
    targetsByOrigin: resolveRelativeTargets(unit, argument, contextSlot),
  });
  return -index - 2;
}
