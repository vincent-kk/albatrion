import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Share one registry per host slot.
 * @param unit - The unit that evaluates the conditions.
 * @param host - One of the field occurrences at the address.
 * @returns The occurrence that decides each condition at this slot, by its name (`nameGate`).
 */
export function getGateRegistry(
  unit: CompileUnit,
  host: number,
): Map<string, number> {
  const slots = (unit.boundGateIds ??= new Map());
  const slot = unit.graph.slot[host];
  const registry = slots.get(slot) ?? new Map<string, number>();
  slots.set(slot, registry);
  return registry;
}
