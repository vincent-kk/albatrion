import type { SolveInput } from '../../../types/solve';
import type { BoundGate } from '../../types/boundGate';
import type { ConditionResult } from '../../types/conditionResult';
import type { ProjectionState } from '../../types/projectionState';
import { projectField } from '../projection/projectField';
import { evaluateCondition } from '../selection/evaluateCondition';
import type { ConditionOutcome } from '../selection/evaluateCondition';
import { collectGates } from './collectGates';
import { gateDependencies } from './gateDependencies';
import { stronglyConnected } from './stronglyConnected';

/** Complete sweep limit for a condition component. */
const SWEEP_CAP = 50;

/**
 * Resolve condition invocations in dependency order.
 * @param input - Fixed blueprint, sources and operation context
 * @returns Completed projection and evaluations, or the diagnostic sweep
 */
export const settleConditions = (input: SolveInput): ConditionResult => {
  const decisions = new Map<string, boolean | undefined>();
  const state: ProjectionState = {
    input,
    decisions,
    expressions: new Map(
      input.blueprint.expressions.map((expression) => [
        expression.schemaPath,
        expression,
      ]),
    ),
  };
  let root = projectField(state, input.blueprint.root, []);
  const gates = collectGates(state, root);
  const edges = gateDependencies(gates);
  const outcomes = new Map<number, ConditionOutcome>();
  const blocked = new Set<number>();
  const exhausted: BoundGate[] = [];
  for (const component of stronglyConnected(edges)) {
    if (
      component.some((member) =>
        edges[member].some((writer) => blocked.has(writer)),
      )
    ) {
      for (const member of component) blocked.add(member);
      continue;
    }
    const isLoop =
      component.length > 1 || edges[component[0]].includes(component[0]);
    let changed = false;
    const cap = isLoop ? SWEEP_CAP : 1;
    for (let sweep = 0; sweep < cap; sweep++) {
      changed = false;
      for (const member of component) {
        const { occurrence } = gates[member];
        const outcome = evaluateCondition(state, occurrence, root.output);
        if (outcome) outcomes.set(member, outcome);
        if (decisions.get(occurrence.key) === outcome?.value) continue;
        decisions.set(occurrence.key, outcome?.value);
        root = projectField(state, input.blueprint.root, []);
        changed = true;
      }
      if (!changed) break;
    }
    if (isLoop && changed) {
      for (const member of component) {
        blocked.add(member);
        exhausted.push(gates[member].occurrence);
      }
    }
  }
  return {
    root,
    outcomes: gates.flatMap(({ occurrence }, index) => {
      const outcome = outcomes.get(index);
      return outcome ? [{ occurrence, error: outcome.error }] : [];
    }),
    exhausted,
  };
};
