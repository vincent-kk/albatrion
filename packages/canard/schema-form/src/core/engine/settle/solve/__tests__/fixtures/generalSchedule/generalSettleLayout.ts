import type { EquationFact } from '../../../types/equationFact';
import type { EquationResult } from '../frozenSolve/types/equationResult';
import type { LayoutLoops } from './generalLayoutLoops';
import type { LoopCharge } from '../../../types/loopCharge';
import type { ProjectionState } from '../../../types/projectionState';
import { projectField } from '../frozenSolve/utils/projection/projectField';
import { collectEquations } from '../frozenSolve/utils/graph/collectEquations';
import { generalCollectTrimmedArrays } from './generalCollectTrimmedArrays';
import { indexFreshRelation } from './indexFreshRelation';
import { settleComponent } from '../frozenSolve/utils/graph/settleComponent';
import { generalSettleLoop } from './generalSettleLoop';
import { stronglyConnected } from '../frozenSolve/utils/graph/stronglyConnected';
import { scheduleObservation } from './scheduleObservation';
import { gateCallOracle } from './gateCallOracle';

/**
 * Run one fixed layout, solving each component after its predecessors.
 * @param state - Fresh registers and the current projection capacity
 * @param budget - Invocation-local changed-evaluation charges
 * @param reverseIndependent - Reverse traversal only between independent components
 * @param loops - Registers supplied by this Solve's preceding layout and produced by this layout
 * @returns Complete readings or diagnostic sweeps of the exhausted components
 */
export const generalSettleLayout = (
  state: ProjectionState,
  budget: Map<string, LoopCharge>,
  reverseIndependent: boolean,
  loops?: LayoutLoops,
): EquationResult => {
  const layout = projectField(
    { ...state, isCollectingEquations: true },
    state.input.blueprint.root,
    [],
  );
  let root = layout;
  const equations = collectEquations(state, layout);
  if (gateCallOracle.results)
    gateCallOracle.present = new Set(
      equations.flatMap((member) => member.kind === 'gate' ? [member.rule.key] : []),
    );
  const trimmed = generalCollectTrimmedArrays(layout);
  const edges = indexFreshRelation(
    equations,
    layout,
    trimmed,
    state.input.load,
  );
  const facts = new Map<string, EquationFact>();
  const blocked = new Set<number>();
  const exhausted = new Set<number>();
  const components = stronglyConnected(edges);
  const reverse = stronglyConnected(edges, true);
  scheduleObservation.components.push([components, reverse]);
  for (const component of reverseIndependent ? reverse : components) {
    if (
      component.some((member) =>
        edges[member].some((writer) => blocked.has(writer)),
      )
    ) {
      for (const member of component) blocked.add(member);
      continue;
    }
    const members = component.map((ordinal) => equations[ordinal]);
    const isLoop =
      component.length > 1 || edges[component[0]].includes(component[0]);
    const result =
      isLoop && loops
        ? generalSettleLoop(
            state,
            root,
            members,
            component.map((ordinal) => [
              equations[ordinal].rule.key,
              equations[ordinal].rule.declaration.id,
              edges[ordinal]
                .map((writer) => equations[writer].rule.key)
                .sort(),
            ]),
            layout,
            trimmed,
            loops,
            budget,
          )
        : settleComponent(state, root, members, isLoop ? budget : undefined);
    root = result.root;
    for (const [key, fact] of result.facts) facts.set(key, fact);
    if (result.exhausted)
      for (const member of component) {
        blocked.add(member);
        exhausted.add(member);
      }
  }
  const exhaustedEquations = equations.filter((_, index) =>
    exhausted.has(index),
  );
  if (exhaustedEquations.length > 0) {
    const exhaustedGateTargets = new Set(
      exhaustedEquations.flatMap((equation) =>
        equation.kind === 'gate' ? [...equation.targets] : [],
      ),
    );
    if (exhaustedGateTargets.size > 0)
      root = projectField(
        { ...state, exhaustedGateTargets },
        state.input.blueprint.root,
        [],
      );
  }
  if (gateCallOracle.results && gateCallOracle.present) {
    for (const key of gateCallOracle.results.keys())
      if (!gateCallOracle.present.has(key)) gateCallOracle.results.delete(key);
    gateCallOracle.present = undefined;
  }
  return {
    root,
    computed: state.computed,
    equations,
    edges,
    trimmed,
    outcomes: equations.flatMap(({ rule }) => {
      const fact = facts.get(rule.key);
      return fact ? [fact] : [];
    }),
    exhausted: exhaustedEquations,
  };
};
