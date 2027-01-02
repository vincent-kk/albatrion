import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { GATE } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type {
  GateCoordinate,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';

/**
 * Bind one decision that shows an address only while every `active` of its applied contributions holds, and make it the
 * own gate of each occurrence there. The decision is apart from the selection so that the liveness of a field waits only
 * for the conditions it depends on, not for every guard that picks a setting.
 * @param unit - The template of the address; gains a gate occurrence when some contribution states a condition.
 * @param plan - The address's bound contributions and occurrences.
 */
export function bindConjunctionGate(
  unit: CompileUnit,
  { twins, contributions }: SelectionPlan,
): void {
  const { graph } = unit;
  const stated = contributions.filter(
    ({ conditions }) => conditions.length > 0,
  );
  if (stated.length === 0) return;
  const [field] = twins;
  const gate = addOccurrence(graph, GATE, graph.pointer[field], $.Root, -1, 0);
  graph.owner[gate] = field;
  graph.gated[gate].push(field);
  for (const twin of twins) graph.ownGate[twin] = gate;
  const consumed = [
    ...new Set(
      stated
        .flatMap(({ guards, conditions }) => [
          ...guards,
          ...conditions.flatMap((condition) => [
            ...condition.appliesWhen,
            condition.gate,
          ]),
        ])
        .map(({ occurrence }) => occurrence),
    ),
  ];
  /** The place of a decision among the consumed facts, with the value it needs. */
  const place = ({ occurrence, negated }: GateCoordinate) =>
    [consumed.indexOf(occurrence), !negated] as const;
  const placed = stated.map(({ guards, conditions }) => ({
    guards: guards.map(place),
    conditions: conditions.map(({ gate: own, appliesWhen }) => ({
      own: place(own),
      appliesWhen: appliesWhen.map(place),
    })),
  }));
  graph.formula[gate] = (facts) => {
    const holds = ([at, wanted]: ReturnType<typeof place>): boolean =>
      facts[at] === wanted;
    return placed.every(
      ({ guards, conditions }) =>
        !guards.every(holds) ||
        conditions.every(
          ({ own, appliesWhen }) => holds(own) || !appliesWhen.every(holds),
        ),
    );
  };
  graph.reads[gate] = consumed;
  unit.holders.push(consumed);
}
