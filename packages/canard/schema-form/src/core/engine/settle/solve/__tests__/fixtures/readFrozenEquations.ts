import type { Equation } from '../../types/equation';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { Equation as FrozenEquation } from './frozenSolve/types/equation';
import type { LayoutEquationResult as FrozenLayoutEquationResult } from './frozenSolve/types/equationResult';

// D139: the frozen copies and the general judges were frozen against gate and formula equations.
// Every hand-over of a product equation or solution to them goes through this file, which removes
// the flag equations, sinks that no gate or formula reads, so the frozen code receives what it was
// frozen against.

/**
 * Narrow one product equation to the kinds the frozen code knows.
 * @param equation - A product equation handed to a frozen or general judge
 * @returns The same equation
 * @throws Error when it is a flag: a judge that receives single equations has no frozen
 * counterpart for one, so its corpus must not reach it
 */
export function readFrozenEquation(equation: Equation): FrozenEquation {
  if (equation.kind === 'flag')
    throw new Error(`D139: a flag equation reached a frozen judge: ${equation.rule.key}`);
  return equation;
}

/**
 * Remove the flag equations of a graph and renumber the remaining read edges.
 * @param graph - Product equations in canonical order with their direct read predecessors
 * @returns The gate and formula equations in the same order, each with its predecessors; no edge
 * names a flag, because no equation reads one
 */
export function readFrozenGraph(graph: {
  readonly equations: readonly Equation[];
  readonly edges: readonly (readonly number[])[];
}): { equations: FrozenEquation[]; edges: number[][] } {
  const ordinals: number[] = [];
  const equations: FrozenEquation[] = [];
  for (const equation of graph.equations) {
    ordinals.push(equation.kind === 'flag' ? -1 : equations.length);
    if (equation.kind !== 'flag') equations.push(equation);
  }
  const edges = graph.edges.flatMap((writers, ordinal) =>
    ordinals[ordinal] < 0 ? [] : [writers.map((writer) => {
      if (ordinals[writer] < 0) throw new Error(`D139: equation ${ordinal} reads flag ${writer}`);
      return ordinals[writer];
    })]);
  return { equations, edges };
}

/**
 * Copy a product solution for a frozen view without its flag equations.
 * @param solution - The product's layout result, left unchanged
 * @returns A copy whose graph, equations and exhausted members hold gates and formulas only
 */
export function readFrozenSolution(solution: LayoutEquationResult): FrozenLayoutEquationResult {
  const graph = readFrozenGraph(solution.defaultGraph);
  const defaultGraph = { ...graph, trimmed: solution.defaultGraph.trimmed };
  return {
    ...solution,
    defaultGraph,
    equations: defaultGraph.equations,
    edges: defaultGraph.edges,
    exhausted: solution.exhausted.map(readFrozenEquation),
  };
}
