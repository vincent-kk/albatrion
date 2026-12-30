import { nameFact } from '../../../../../../../../foundations/utils/cache/nameFact';
import {
  keepMemo,
  readMemo,
} from '../../../../../../../../foundations/utils/cache/inputMemo';
import type { SchemaSite } from '../../../../../../structures/contract/types/calculator';
import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import { collectApplied } from '../../../../../../structures/state/utils/selections/collectApplied';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { AbsentRowReader } from './createRowReader';

/** Begins the name of what a missing row reads. No row that is there has it in the names of its decisions. */
const ABSENT_MARK = '-';

/** The facts of an address in a row that is not there, with the field that its node would be. */
type OwnFacts = SchemaSite & Pick<SelectedFacts, 'field'>;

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
  { readGuard, readStandingAt, decideCondition }: AbsentRowReader,
): (facts: readonly unknown[]) => OwnFacts {
  const plan = graph.selections?.get(id);
  if (plan) {
    // What a place consumes is known before the first selection.
    const listed = [
      ...plan.contributions,
      ...(plan.walk?.ways.flat() ?? []),
    ].flatMap(({ guards }) => guards);
    const guards = new Map(listed.map((gate) => [gate, readGuard(gate)]));
    const asked = plan.walk?.order.read.values() ?? [];
    const standings = new Map(
      [...asked].map((at) => [at, readStandingAt(at)]),
    );
    const select = (facts: readonly unknown[]): SelectedFacts =>
      plan.resolve(
        collectApplied(
          plan,
          (gate) => guards.get(gate)!(facts),
          (at) => standings.get(at)?.(facts),
        ),
      );
    if (!plan.walk) return select;
    // Every list around asks for the same row, and a walk costs more than the name of what it depends on.
    return (facts) => {
      const key =
        ABSENT_MARK +
        [...guards.values()].map((holds) => (holds(facts) ? 1 : 0)).join('') +
        [...standings.values()].map((read) => nameFact(read(facts))).join('');
      const held = readMemo(plan.keys, key);
      if (held) return held;
      const selected = select(facts);
      keepMemo(plan.keys, key, selected);
      return selected;
    };
  }
  const { edge, selections, kinds } = drafts[id];
  const declared: OwnFacts = Object.freeze({
    field: id,
    edge,
    selections,
    kinds,
    hasTypeConflict: false,
  });
  const undeclared = Object.freeze({ ...declared, field: -1, selections: [] });
  const gates = selections
    .flatMap((contribution) => contribution.gates)
    .filter(({ isOfField, decidesField }) => !isOfField && !decidesField)
    .map(({ condition, negated, host }) => ({
      negated,
      decision: decideCondition(condition, graph.depth[id] - host.climbSteps),
    }));
  return (facts) =>
    gates.every(({ decision, negated }) => decision(facts) === !negated)
      ? declared
      : undeclared;
}
