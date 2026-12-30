import { impliesNeeds } from '../../../../../../../foundations/utils/conditions/impliesNeeds';
import type { GateInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { createNameSets } from './createNameSets';
import { createNeedsReader } from './createSupplyReader/createNeedsReader';
import { nameHeldGate } from './createSupplyReader/nameHeldGate';

/** Names the question for one of several declarations, which no condition is. */
const SUPPLIERS = '';

/**
 * Create what tells whether some declaration applies whenever another one does: all its conditions are among those of the other
 * one, or follow from them. What several ways bring applies by each of them, so each way of the other one needs such a
 * declaration, and of that one a single way is enough (`impliesNeeds`).
 * @param suppliers - The conditions of each declaration one of which is needed.
 * @param answersBehind - The answers of the place from which others follow (`CompileUnit.answersBehind`).
 * @returns A function of the conditions of the other one.
 */
export function createSupplyReader(
  suppliers: readonly (readonly GateInput[])[],
  answersBehind: CompileUnit['answersBehind'],
): (gates: readonly GateInput[]) => boolean {
  const lists = suppliers.map(nameAll);
  const sets = createNameSets(lists);
  lists.forEach(sets.add);
  const readNeeds = createNeedsReader(answersBehind);
  let asked: Parameters<typeof impliesNeeds>[1] | undefined;
  return (gates) => {
    if (sets.hasWithin(nameAll(gates))) return true;
    asked ??= {
      fixed: new Map(),
      joined: [{ name: SUPPLIERS, ways: suppliers.flatMap((each) => readNeeds(each) ?? []) }],
    };
    const known = readNeeds(gates);
    // Without a joined condition on either side the names have told all.
    const isJoined = [known, ...asked.joined[0].ways].some(
      (needs) => needs !== undefined && needs.joined.length > 0,
    );
    return isJoined && known !== undefined && impliesNeeds(known, asked);
  };
}

/** Name every condition of a list. */
const nameAll = (gates: readonly GateInput[]) =>
  gates.map((gate) => nameHeldGate(gate));
