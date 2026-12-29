import type { GateInput } from '../../types/graphInput';

/**
 * List every authored condition that some way to a contribution has, each once, also those behind a joined one.
 * @param gates - The conditions of a contribution.
 */
export function listGates(gates: readonly GateInput[]): readonly GateInput[] {
  const reached = new Set(gates);
  // The set grows while it is read: a joined condition leads to those of its ways.
  for (const { condition } of reached)
    if ('ways' in condition) for (const each of condition.lists.flat()) reached.add(each);
  return [...reached].filter(({ condition }) => !('ways' in condition));
}
