import type {
  ContributionInput,
  EdgeInput,
  GateInput,
} from '../../../../../structures/contract/types/graphInput';

/**
 * Select the contributions of one candidate edge whose gates all hold. A gate holds when its prerequisites hold and
 * its condition's decision equals `!negated`; a literal decides itself, any other condition is decided by the
 * value the caller supplies, and an undecided condition holds neither way.
 * @param edge - A candidate edge
 * @param readGateValue - The decision of a gate's condition at this field
 * @returns The selected contributions in edge order
 */
export function selectOnEdge(
  edge: EdgeInput,
  readGateValue: (gate: GateInput) => boolean | undefined,
): ContributionInput[] {
  const memo = new Map<GateInput, boolean>();
  const holds = (gate: GateInput): boolean => {
    const known = memo.get(gate);
    if (known !== undefined) return known;
    const decision = 'literal' in gate.condition ? gate.condition.literal : readGateValue(gate);
    const result = gate.prerequisites.every(holds) && decision === !gate.negated;
    memo.set(gate, result);
    return result;
  };
  return edge.contributions.filter((contribution) => contribution.gates.every(holds));
}
