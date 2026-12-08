import { sameModelValue } from '../../../../utils/readings/sameModelValue';
import type { Equation } from '../../../types/equation';
import type { LayoutLoops } from '../../../types/layoutLoops';
import type { LoopCharge } from '../../../types/loopCharge';
import type { ProjectedField } from '../../../types/projectedField';
import type { LayoutProjectionState } from '../../../types/projectionState';
import type { CheckpointRows } from '../../projection/candidate/rows/CheckpointRows';
import { projectField } from '../../projection/projectField';
import { repairProjection } from '../../projection/repairProjection';
import { readDecisionCell } from '../../projection/candidate/registers/readDecisionCell';
import { settleComponent } from '../settleComponent';
import { readLoopFacts } from './settleLoop/readLoopFacts';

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
 * @param checkpoint - Draft and predecessor rows supplying the loop cells
 * @param rows - Current row coordinates aligned with the loop members
 * @returns The completed or diagnostic projection and new evaluation facts
 */
export function settleLoop(
  state: LayoutProjectionState,
  root: ProjectedField,
  members: readonly Equation[],
  topology: readonly unknown[],
  layout: ProjectedField,
  trimmed: readonly string[],
  loops: LayoutLoops,
  budget: Map<string, LoopCharge>,
  checkpoint: CheckpointRows,
  rows: readonly number[],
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
      const coordinate = previous.registers[index];
      if (coordinate === undefined) continue;
      const before = checkpoint.predecessor?.rows.read(Math.abs(coordinate) - 1);
      const decision = member.kind === 'derived' ? undefined : readDecisionCell(before?.decisions, member.rule.key);
      if (member.kind !== 'derived' && decision?.value !== undefined) {
        hasGateDecision = true;
        state.decisions.reuse(member.rule.key, decision, false);
      }
      const computed = before?.formula;
      if (member.kind === 'derived' && computed) {
        state.computed.reuse(member.rule.source.slot, computed, coordinate < 0);
        for (const target of member.targets) targets.add(target);
      }
    }
    loops.completed.push(previous);
    return {
      root: hasGateDecision
        ? projectField(state, state.input.blueprint.root, [])
        : repairProjection(state, root, { targets }),
      facts: new Map(),
      withdrawn: new Map(),
      exhausted: false,
    };
  }
  const result = settleComponent(state, root, members, budget);
  if (!result.exhausted)
    loops.completed.push({
      topology,
      inputs,
      registers: members.map((member, ordinal) => {
        const coordinate = rows[ordinal] + 1;
        if (member.kind !== 'derived')
          return state.decisions.get(member.rule.key) === undefined ? undefined : coordinate;
        const { slot } = member.rule.source;
        if (state.computed.get(slot)?.key.declaration !== member.rule.expression.schemaPath)
          return undefined;
        return state.computed.isHeld(slot) ? -coordinate : coordinate;
      }),
    });
  return result;
}
