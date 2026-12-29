import type { BlueprintGate } from '../../types/node';

/**
 * List every authored condition that some way to a declaration has, each once, also those behind a joined one.
 * @param gates - The conditions of a declaration.
 */
export function listGates(gates: readonly BlueprintGate[]): readonly BlueprintGate[] {
  const reached = new Set(gates);
  // The set grows while it is read: a joined condition leads to those of its ways.
  for (const gate of reached)
    if (gate.kind === 'ways') for (const each of gate.condition.lists.flat()) reached.add(each);
  return [...reached].filter(({ kind }) => kind !== 'ways');
}
