import type { GateInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { isJoinedGate } from './compileSelectionField/bindJoinedGate';
import { createNameSets } from './createNameSets';
import { createImpliedNames } from './createSupplyReader/createImpliedNames';
import { nameHeldGate } from './createSupplyReader/nameHeldGate';

/**
 * Create what tells whether some declaration applies whenever another one does: all its conditions are among those of the other
 * one, or follow from them. What several ways bring applies by each of them, so each way of the other one needs such a
 * declaration, and of that one a single way is enough.
 * @param suppliers - The conditions of each declaration one of which is needed.
 * @param answersBehind - The answers of the place from which others follow (`CompileUnit.answersBehind`).
 * @returns A function of the conditions of the other one. Each joined condition is asked once with the conditions that all ways
 *   have, so what takes the conditions of several levels together counts as not supplied.
 */
export function createSupplyReader(
  suppliers: readonly (readonly GateInput[])[],
  answersBehind: CompileUnit['answersBehind'],
): (gates: readonly GateInput[]) => boolean {
  const lists = suppliers.map((gates) => nameAll(gates));
  const sets = createNameSets(lists);
  lists.forEach(sets.add);
  let implied: ReturnType<typeof createImpliedNames> | undefined;
  return (gates) => {
    const own = nameAll(gates);
    if (sets.hasWithin(own)) return true;
    const readImplied = (implied ??= createImpliedNames(suppliers.flat(), answersBehind));
    const met = new Map<string, boolean>();
    /** Tell whether one comes with a list of conditions, or by each way through one that is joined. */
    const isSupplied = (list: readonly GateInput[], around: number): boolean =>
      sets.hasWithin([...readImplied([...own, ...nameAll(list, around)])]) ||
      list.some((gate) => isSuppliedByWays(gate, around));
    const isSuppliedByWays = (gate: GateInput, around: number): boolean => {
      if (!isJoinedGate(gate)) return false;
      const name = nameHeldGate(gate, around);
      const answer =
        met.get(name) ??
        gate.condition.lists.every((list) =>
          isSupplied(list, around + gate.host.climbSteps),
        );
      met.set(name, answer);
      return answer;
    };
    return isSupplied(gates, 0);
  };
}

/** Name every condition of a list. */
const nameAll = (gates: readonly GateInput[], around?: number) =>
  gates.map((gate) => nameHeldGate(gate, around));
