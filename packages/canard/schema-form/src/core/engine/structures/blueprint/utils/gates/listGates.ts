import type { BlueprintGate } from '../../types/node';

/**
 * List every authored condition that some way to a declaration has, each once, also those behind a joined one. What an open
 * alternative asks before it gives children (`GateWays.after`) chooses no declaration and is left out.
 * @param gates - The conditions of a declaration.
 */
export function listGates(gates: readonly BlueprintGate[]): readonly BlueprintGate[] {
  const reached = new Set(gates);
  // The set grows while it is read: a joined condition leads to those of its ways.
  for (const gate of reached)
    if (gate.kind === 'ways' && !gate.condition.after)
      for (const each of gate.condition.lists.flat()) reached.add(each);
  return [...reached].filter(({ kind }) => kind !== 'ways');
}
