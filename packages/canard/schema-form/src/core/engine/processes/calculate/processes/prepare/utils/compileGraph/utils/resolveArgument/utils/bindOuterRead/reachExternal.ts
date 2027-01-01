import type { CompileUnit } from '../../../../../../types/compileUnit';

/**
 * Register a read of an enclosing occurrence through every intervening template.
 * @param unit - The reading template.
 * @param owner - The enclosing graph that owns the read.
 * @param at - The occurrence in the enclosing graph.
 * @returns The placeholder for the external coordinate, fixed after binding all graphs.
 */
export function reachExternal(
  unit: CompileUnit,
  owner: CompileUnit,
  at: number,
): number {
  const reached = (unit.outerReads ??= new Map());
  const known = reached.get(owner) ?? new Map<number, number>();
  reached.set(owner, known);
  const met = known.get(at);
  if (met !== undefined) return met;
  const local =
    unit.parent === owner ? at : reachExternal(unit.parent!, owner, at);
  let external = unit.graph.externals.indexOf(local);
  if (external < 0) external = unit.graph.externals.push(local) - 1;
  known.set(at, -(external + 2));
  return -(external + 2);
}
