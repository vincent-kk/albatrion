import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  ContributionInput,
  GateInput,
} from '../../../../../../../structures/contract/types/graphInput';
import { createNameSets } from '../../createNameSets';
import { isOnlyWithin } from '../../solveSelectedKinds/isOnlyWithin';
import { isJoinedGate } from '../bindJoinedGate';
import { createImpliedNames } from './needsStaticKinds/createImpliedNames';
import { nameHeldGate } from './needsStaticKinds/nameHeldGate';

/**
 * Tell whether the static kinds of an edge can win: a declaration can apply while no conjunction that states kinds does. One
 * applies with the declaration for certain when all its conditions are among those of the declaration, or follow from them. What
 * several ways bring applies by each of them, so each way of the declaration needs one, and one way of the other is enough.
 * @param contributions - What the edge carries.
 */
export function needsStaticKinds(
  contributions: readonly ContributionInput[],
): boolean {
  const open = contributions.filter(
    (contribution) =>
      contribution.role === DECLARATION_ROLE_DECLARATION &&
      !suppliesKinds(contribution),
  );
  if (!open.length) return false;
  const suppliers = contributions.filter(suppliesKinds);
  const lists = suppliers.map(({ gates }) => nameAll(gates));
  const sets = createNameSets(lists);
  lists.forEach(sets.add);
  if (open.every(({ gates }) => sets.hasWithin(nameAll(gates)))) return false;
  const readImplied = createImpliedNames(suppliers.flatMap(({ gates }) => gates));
  const isSupplied = ({ gates }: ContributionInput): boolean => {
    const own = nameAll(gates);
    const met = new Map<string, boolean>();
    /** Tell whether kinds come with a list of conditions, or by each way through one that is joined. */
    const isMet = (list: readonly GateInput[], around: number): boolean =>
      sets.hasWithin([...readImplied([...own, ...nameAll(list, around)])]) ||
      list.some((gate) => isJoinedGate(gate) && isMetByWays(gate, around));
    const isMetByWays = (gate: GateInput, around: number): boolean => {
      const name = nameHeldGate(gate, around);
      const known = met.get(name);
      if (known !== undefined || !isJoinedGate(gate)) return known === true;
      const answer = gate.condition.lists.every((list) =>
        isMet(list, around + gate.host.climbSteps),
      );
      met.set(name, answer);
      return answer;
    };
    return isMet(gates, 0);
  };
  return !open.every(isSupplied);
}

/** Tell whether a contribution gives its kinds to the field whenever it applies. */
const suppliesKinds = (contribution: ContributionInput): boolean =>
  contribution.kinds !== undefined &&
  !isOnlyWithin(contribution) &&
  contribution.declarationContext === DECLARATION_CONTEXT_CONJUNCTION &&
  !contribution.admissionOnly;

/** Name every condition of a list. */
const nameAll = (gates: readonly GateInput[], around?: number) =>
  gates.map((gate) => nameHeldGate(gate, around));
