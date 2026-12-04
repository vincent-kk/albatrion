import type { Equation } from '../../../../types/equation';
import type { LayoutLoops } from '../../../../types/layoutLoops';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ProjectionState } from '../../../../types/projectionState';
import { readLoopFacts } from '../settleLoop/readLoopFacts';

/**
 * Keep a skipped loop's canonical start until the next discovery can consult it.
 * @param loops - Layout-local list of completed loops
 * @param state - Fixed inputs and registers of this layout
 * @param members - Authored members of the loop
 * @param topology - Matching occurrence and incoming edge coordinates
 * @param root - Canonical projection before applying this loop's registers
 * @param layout - Candidate layout before any component evaluation
 * @param trimmed - Current suffix masking routes
 */
export function recordHeldLoop(
  loops: LayoutLoops,
  state: ProjectionState,
  members: readonly Equation[],
  topology: readonly unknown[],
  root: ProjectedField,
  layout: ProjectedField,
  trimmed: readonly string[],
): void {
  loops.completed.push({
    topology,
    get inputs() {
      return members.map((member) => readLoopFacts(state, member, root, layout, trimmed));
    },
    registers: members.map((member) =>
      member.kind === 'derived'
        ? { computed: state.computed.get(member.rule.source.slot) }
        : {},
    ),
  });
}
