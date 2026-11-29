import type { SolveInput } from '../../../types/solve';
import type { Equation } from '../../types/equation';
import type { EquationFact } from '../../types/equationFact';
import type { EquationResult } from '../../types/equationResult';
import type { ProjectionState } from '../../types/projectionState';
import { projectField } from '../projection/projectField';
import { applyEquation } from './applyEquation';
import { collectEquations } from './collectEquations';
import { equationDependencies } from './equationDependencies';
import { stronglyConnected } from './stronglyConnected';

/** Complete sweep limit for a declaration component. */
const SWEEP_CAP = 50;

/**
 * Resolve authored equations with each component's predecessors complete.
 * @param input - Fixed blueprint, sources and operation context
 * @returns Last complete projection and the evaluations that produced it
 */
export const settleEquations = (input: SolveInput): EquationResult => {
  const state: ProjectionState = {
    input,
    decisions: new Map(),
    computed: new Map(),
    expressions: new Map(
      input.blueprint.expressions.map((expression) => [
        expression.schemaPath,
        expression,
      ]),
    ),
  };
  let root = projectField(state, input.blueprint.root, []);
  const equations = collectEquations(state, root);
  const edges = equationDependencies(equations);
  const outcomes = new Map<number, EquationFact>();
  const blocked = new Set<number>();
  const exhausted: Equation[] = [];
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
        const evaluation = applyEquation(state, equations[member], root);
        if (evaluation.fact) outcomes.set(member, evaluation.fact);
        if (!evaluation.changed) continue;
        root = projectField(state, input.blueprint.root, []);
        changed = true;
      }
      if (!changed) break;
    }
    if (isLoop && changed) {
      for (const member of component) {
        blocked.add(member);
        exhausted.push(equations[member]);
      }
    }
  }
  return {
    root,
    computed: state.computed,
    outcomes: equations.flatMap((_, index) => {
      const fact = outcomes.get(index);
      return fact ? [fact] : [];
    }),
    exhausted,
  };
};
