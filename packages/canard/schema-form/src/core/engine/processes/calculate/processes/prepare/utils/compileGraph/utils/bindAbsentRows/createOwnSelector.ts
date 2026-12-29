import type { SchemaSite } from '../../../../../../structures/contract/types/calculator';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { collectApplied } from '../../../../../../structures/state/utils/selections/collectApplied';
import type { CompileUnit } from '../../../../types/compileUnit';
import { listOrderGates } from '../bindTemplateRoot/listOrderGates';
import type { AbsentRowReader } from './createRowReader';

/**
 * Create what tells the declarations of an address in a row that is not there.
 * @param unit - The unit of the address.
 * @param id - The first field occurrence at the address.
 * @param reader - Reads in the row.
 * @returns A function from what the reader reads to the facts, without a contribution where none applies.
 */
export function createOwnSelector(
  { graph, drafts }: CompileUnit,
  id: number,
  { decide, decideCondition }: AbsentRowReader,
): (facts: readonly unknown[]) => SchemaSite {
  const plan = graph.selections?.get(id);
  if (plan) {
    // What a place consumes is known before the first selection.
    const listed = [
      ...plan.contributions.flatMap(({ guards }) => guards),
      ...listOrderGates(plan.placeOrder?.pairs ?? []),
    ];
    const decisions = new Map(
      listed.map((gate) => [gate, decide(gate.occurrence)]),
    );
    return (facts) => {
      const holds = (gate: GateCoordinate) =>
        decisions.get(gate)!(facts) === !gate.negated;
      return plan.resolve(collectApplied(plan, holds));
    };
  }
  const { edge, selections, kinds } = drafts[id];
  const declared: SchemaSite = Object.freeze({
    edge,
    selections,
    kinds,
    hasTypeConflict: false,
  });
  const undeclared = Object.freeze({ ...declared, selections: [] });
  const gates = selections
    .flatMap((contribution) => contribution.gates)
    .filter(({ decidesField }) => !decidesField)
    .map(({ condition, negated, host }) => ({
      negated,
      decision: decideCondition(condition, graph.depth[id] - host.climbSteps),
    }));
  return (facts) =>
    gates.every(({ decision, negated }) => decision(facts) === !negated)
      ? declared
      : undeclared;
}
