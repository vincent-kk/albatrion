import type { WalkedAround } from '../../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../graph/types/selection';
import { listGuardLists } from '../../../../graph/utils/walks/listGuards/listGuardLists';

/**
 * Number the conditions of an address, the same one with the same side once.
 * @param walked - The ways to the contributions of the address.
 * @returns The conditions by number, the numbers of each list, and those of each contribution, the innermost first.
 */
export function numberGuards(walked: Pick<WalkedAround, 'walk' | 'contributions'>) {
  const distinct: GateCoordinate[] = [];
  const known = new Map<number, number>();
  const number = (guard: GateCoordinate): number => {
    const { occurrence, negated, isAssumed, isRefused } = guard;
    const side = (negated ? 1 : 0) + (isAssumed ? 2 : 0) + (isRefused ? 4 : 0);
    const code = occurrence * 8 + side;
    const met = known.get(code) ?? distinct.push(guard) - 1;
    known.set(code, met);
    return met;
  };
  const numbers = new Map(
    listGuardLists(walked).map((guards) => [guards, guards.map(number)] as const),
  );
  // Fields open from the outside in, so below a closed one the innermost condition is the one most likely refused.
  const own = walked.contributions.map(({ guards }) => [...numbers.get(guards)!].reverse());
  return { distinct, numbers, own };
}
