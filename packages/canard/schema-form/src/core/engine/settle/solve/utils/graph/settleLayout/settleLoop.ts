import { sameModelValue } from '../../../../utils/readings/sameModelValue';
import type { Equation } from '../../../types/equation';
import type { LayoutLoops } from '../../../types/layoutLoops';
import type { LoopCharge } from '../../../types/loopCharge';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { projectField } from '../../projection/projectField';
import { repairProjection } from '../../projection/repairProjection';
import { settleComponent } from '../settleComponent';
import { readLoopFacts } from './settleLoop/readLoopFacts';
import { replayHeldLoop } from './settleLoop/replayHeldLoop';

/**
 * Complete one loop after its predecessors, using only evidence from the adjacent layout.
 * @param state - Current canonical registers and fixed Solve inputs
 * @param root - Canonical projection with predecessor registers already applied
 * @param members - Ordered equations of this loop
 * @param topology - Stable occurrence keys and direct incoming edges of those members
 * @param layout - Provisional bound tree including every alternative
 * @param trimmed - Potentially trimming arrays in this layout
 * @param loops - Completed loops of the preceding and current layouts
 * @param budget - Counts already spent in this Solve
 * @param rootPositions - Admitted direct scalar binding coordinates for held replay
 * @returns The completed or diagnostic projection and new evaluation facts
 */
export function settleLoop(
  state: ProjectionState,
  root: ProjectedField,
  members: readonly Equation[],
  topology: readonly unknown[],
  layout: ProjectedField,
  trimmed: readonly string[],
  loops: LayoutLoops,
  budget: Map<string, LoopCharge>,
  rootPositions?: ReadonlyMap<string, number>,
): ReturnType<typeof settleComponent> {
  const inputs = members.map((member) =>
    readLoopFacts(state, member, root, layout, trimmed),
  );
  const previous = loops.previous.find((entry) =>
    sameModelValue(entry.topology, topology, true),
  );
  if (previous && sameModelValue(previous.inputs, inputs, true)) {
    const targets = new Set<string>();
    let hasGateDecision = false;
    for (const [index, member] of members.entries()) {
      const { decision, computed } = previous.registers[index];
      if (member.kind === 'gate' && decision !== undefined) {
        hasGateDecision = true;
        state.decisions.set(member.rule.key, decision);
      }
      if (member.kind === 'derived' && computed) {
        state.computed.set(member.rule.source.slot, computed);
        for (const target of member.targets) targets.add(target);
      }
    }
    loops.completed.push(previous);
    return {
      root: hasGateDecision
        ? projectField(state, state.input.blueprint.root, [])
        : repairProjection(state, root, { targets }),
      facts: new Map(),
      exhausted: false,
    };
  }
  const result =
    (rootPositions && replayHeldLoop(state, root, members, rootPositions, budget)) ??
    settleComponent(state, root, members, budget);
  if (!result.exhausted)
    loops.completed.push({
      topology,
      inputs,
      registers: members.map((member) => {
        if (member.kind === 'gate')
          return { decision: state.decisions.get(member.rule.key) };
        const computed = state.computed.get(member.rule.source.slot);
        return computed?.key.declaration === member.rule.expression.schemaPath
          ? { computed }
          : {};
      }),
    });
  return result;
}
