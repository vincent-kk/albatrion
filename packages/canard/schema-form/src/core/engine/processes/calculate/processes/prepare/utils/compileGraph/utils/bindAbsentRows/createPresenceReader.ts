import type { AbsentSite } from '../../../../../../structures/contract/types/calculator';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { AbsentRowReader } from './createRowReader';

/**
 * Create what tells whether every row that is not there has a field. The `active` of the field has to hold, and one that asks the
 * row does not for some rows. One in a piece that asks the row counts as well, because the piece applies to some of them.
 * @param unit - The unit of the field.
 * @param id - The first occurrence at its address.
 * @param reader - Reads in the row.
 * @returns A function from what the reader reads and the facts of the field to the answer.
 */
export function createPresenceReader(
  { graph, drafts }: CompileUnit,
  id: number,
  { decide, decideCondition, readHeld }: AbsentRowReader,
): (facts: readonly unknown[], site: AbsentSite) => boolean {
  const plan = graph.selections?.get(id);
  if (!plan) {
    const conditions = drafts[id].selections
      .flatMap(({ gates }) => gates)
      .filter(({ decidesField }) => decidesField)
      .map(({ condition, negated, host }) => ({
        negated,
        decision: decideCondition(
          condition,
          graph.depth[id] - host.climbSteps,
        ),
      }));
    return (facts) =>
      conditions.every(({ decision, negated }) => decision(facts) === !negated);
  }
  const bind = ({ occurrence, negated }: GateCoordinate) => {
    const decision = decide(occurrence);
    return {
      holds: (facts: readonly unknown[]) => decision(facts) === !negated,
      fails: (facts: readonly unknown[]) => decision(facts) === negated,
    };
  };
  const conditions = plan.contributions.flatMap(({ guards, conditions: own }) =>
    own.map(({ gate, appliesWhen }) => ({
      guards: guards.map(readHeld),
      gate: bind(gate),
      owners: appliesWhen.map(bind),
    })),
  );
  return (facts, { selections }) =>
    conditions.every(
      ({ guards, gate, owners }) =>
        gate.holds(facts) ||
        guards.some((held) => held(facts) === false) ||
        owners.some(({ fails }) => fails(facts)),
    ) && isDeclared(selections);
}

/** Settings alone make no field. */
const isDeclared = (selections: AbsentSite['selections']): boolean =>
  selections.some(({ role }) => role === 'declaration');
