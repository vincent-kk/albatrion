import type { GateRegistry } from '../../../../../../structures/graph/types/graphAdmission';
import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Share one registry per host slot, retaining it when recursive bindings need it at installation.
 * @param unit - The unit that evaluates the condition.
 * @param host - One of the field occurrences at the address.
 * @returns The decisions at this slot by authored condition and prerequisites.
 */
export function getGateRegistry(unit: CompileUnit, host: number): GateRegistry {
  const slots = (unit.boundGateIds ??= new Map());
  if (unit.compilation.admission?.recursiveProperties) unit.graph.siteGates = slots;
  const slot = unit.graph.slot[host];
  let registry = slots.get(slot);
  if (!registry) slots.set(slot, (registry = new Map()));
  return registry;
}
