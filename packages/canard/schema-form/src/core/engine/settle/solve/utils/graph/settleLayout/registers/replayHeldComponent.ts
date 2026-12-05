import type { LoopCharge } from '../../../../types/loopCharge';
import type { ProjectedField } from '../../../../types/projectedField';
import type { LayoutProjectionState } from '../../../../types/projectionState';
import { readHeldSweep } from './replayHeldComponent/readHeldSweep';
import type { RegisterEvidence } from './readCheckpointComponent';

/**
 * Install a held sweep only when every cell proves its canonical evaluation.
 * @param state - Active register version and inputs
 * @param evidence - Successful predecessor cells in component order
 * @param root - Projection of the canonical start
 * @param budget - Charges already spent during this Solve
 * @param carriesHeldSweep - The previous layout obtained its charges from a held sweep
 * @param beforeProjectionChange - Capture any discovery evidence before applying a decision
 * @returns The proven projection, or absence when a fresh sweep is owed
 */
export function replayHeldComponent(
  state: LayoutProjectionState,
  evidence: readonly RegisterEvidence[],
  root: ProjectedField,
  budget: Map<string, LoopCharge>,
  carriesHeldSweep: boolean,
  beforeProjectionChange: () => void,
): ProjectedField | undefined {
  state.decisions.beginSweep();
  const held = readHeldSweep(
    state, evidence, root, budget, carriesHeldSweep, beforeProjectionChange,
  );
  state.decisions.finishSweep(held === undefined);
  if (!held) return undefined;
  for (const [ordinal, register] of evidence.entries()) {
    const { key } = register.member.rule;
    if (register.kind === 'derived')
      state.computed.reuse(register.member.rule.source.slot, register.cell);
    if (!budget.has(key)) budget.set(key, { count: 1, inputs: held.charges[ordinal] });
  }
  return held.root;
}
