import type { EquationFact } from '../../types/equationFact';
import type { EquationResult } from '../../types/equationResult';
import type { LayoutLoops } from '../../types/layoutLoops';
import type { LoopCharge } from '../../types/loopCharge';
import type { ProjectionState } from '../../types/projectionState';
import { projectField } from '../projection/projectField';
import { repairProjection } from '../projection/repairProjection';
import { settleComponent } from './settleComponent';
import { LayoutShape } from './settleLayout/relations/LayoutShape';
import { readHeldRegister } from './settleLayout/readHeldRegister';
import { resolveLayoutGraph } from './settleLayout/resolveLayoutGraph';
import { settleLoop } from './settleLayout/settleLoop';

/**
 * Run one fixed layout, solving each component after its predecessors.
 * @param state - Fresh registers and the current projection capacity
 * @param budget - Invocation-local changed-evaluation charges
 * @param reverseIndependent - Reverse traversal only between independent components
 * @param loops - Registers supplied by this Solve's preceding layout and produced by this layout
 * @returns Complete readings or diagnostic sweeps of the exhausted components
 */
export const settleLayout = (
  state: ProjectionState,
  budget: Map<string, LoopCharge>,
  reverseIndependent: boolean,
  loops?: LayoutLoops,
): EquationResult => {
  const owner = state.layoutRelation ?? {};
  const { isBranchless, hasDerive } = state.input.blueprint.capabilities;
  const shape = isBranchless && !hasDerive
    ? undefined
    : new LayoutShape(owner.current?.frames);
  const layout = projectField(
    { ...state, isCollectingEquations: true, layoutShape: shape },
    state.input.blueprint.root,
    [],
  );
  let root = layout;
  const graph = resolveLayoutGraph(state, layout, shape, owner);
  const { equations, trimmed, edges } = graph;
  const components = reverseIndependent ? graph.reverseComponents : graph.components;
  const facts = new Map<string, EquationFact>();
  const blocked = new Set<number>();
  const exhausted = new Set<number>();
  const rootPositions =
    state.input.canonicalBindings &&
    state.input.blueprint.capabilities.isBranchless &&
    state.input.blueprint.root.kind === 'object' &&
    !state.input.load &&
    equations.length > 0 &&
    state.input.invalidatedAncestors.every((path) => path.length > 0)
      ? graph.rootPositions
      : undefined;
  const heldTargets = new Set<string>();
  /** Apply the pending scalar registers before an evaluator can read their projection. */
  const projectHeld = () => {
    if (heldTargets.size === 0) return;
    root = repairProjection(state, root, { targets: heldTargets });
    heldTargets.clear();
  };
  for (const component of components) {
    if (
      component.some((member) =>
        edges[member].some((writer) => blocked.has(writer)),
      )
    ) {
      for (const member of component) blocked.add(member);
      continue;
    }
    const members = component.map((ordinal) => equations[ordinal]);
    if (
      rootPositions &&
      component.length === 1 &&
      edges[component[0]].length === 0
    ) {
      const member = members[0];
      const held = readHeldRegister(state, member, root, rootPositions);
      if (held && member.kind === 'derived') {
        state.computed.set(member.rule.source.slot, held);
        for (const target of member.targets) heldTargets.add(target);
        continue;
      }
    }
    projectHeld();
    const isLoop =
      component.length > 1 || edges[component[0]].includes(component[0]);
    const result =
      isLoop && loops
        ? settleLoop(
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
            rootPositions,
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
  projectHeld();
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
