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
 * @param startingInputs - Canonical starting facts captured before a staged gate changed the prefix
 * @param rows - Address of each settled member's occurrence row
 */
export function recordHeldLoop(
  loops: LayoutLoops,
  state: ProjectionState,
  members: readonly Equation[],
  topology: readonly unknown[],
  root: ProjectedField,
  layout: ProjectedField,
  trimmed: readonly string[],
  startingInputs: readonly unknown[] | undefined,
  rows: readonly number[],
): void {
  loops.completed.push({
    topology,
    get inputs() {
      return startingInputs ?? members.map((member) => readLoopFacts(state, member, root, layout, trimmed));
    },
    registers: rows.map((address) => -address - 1),
  });
}
