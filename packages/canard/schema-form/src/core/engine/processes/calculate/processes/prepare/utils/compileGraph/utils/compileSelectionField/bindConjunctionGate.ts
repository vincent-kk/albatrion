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
  graph.formula[gate] = (view) => {
    const holds = ({ occurrence, negated }: GateCoordinate): boolean =>
      view[occurrence] === !negated;
    return stated.every(
      ({ guards, conditions }) =>
        !guards.every(holds) ||
        conditions.every(
          (condition) =>
            holds(condition.gate) || !condition.appliesWhen.every(holds),
        ),
    );
  };
  graph.reads[gate] = [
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
  unit.holders.push(graph.reads[gate]);
}
