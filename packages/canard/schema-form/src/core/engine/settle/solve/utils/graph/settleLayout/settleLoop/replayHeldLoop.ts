import type { DerivedResult } from '../../../../types/derivedResult';
import type { Equation } from '../../../../types/equation';
import type { LoopCharge } from '../../../../types/loopCharge';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ProjectionState } from '../../../../types/projectionState';
import { repairProjection } from '../../../projection/repairProjection';
import { readEquationInputs } from '../../readEquationInputs';
import type { settleComponent } from '../../settleComponent';
import { readHeldRegister } from '../readHeldRegister';

/**
 * Install the canonical result and first charge of a loop with only held scalars.
 * @param state - Outside-load Solve with current canonical inputs and registers
 * @param root - Projection supplied by already completed predecessors
 * @param members - Bound loop members in sweep order
 * @param positions - Root child ordinals in the current layout
 * @param budget - Counts and charged tuples of components already evaluated
 * @returns Completed registers and projection, or absence when a sweep is required
 */
export function replayHeldLoop(
  state: ProjectionState,
  root: ProjectedField,
  members: readonly Equation[],
  positions: ReadonlyMap<string, number>,
  budget: Map<string, LoopCharge>,
): ReturnType<typeof settleComponent> | undefined {
  const registers = new Map<
    Extract<Equation, { kind: 'derived' }>,
    DerivedResult
  >();
  for (const member of members) {
    if (member.kind !== 'derived' || budget.has(member.rule.key))
      return undefined;
    const held = readHeldRegister(state, member, root, positions);
    if (!held) return undefined;
    registers.set(member, held);
  }
  const targets = new Set<string>();
  for (const [member, held] of registers) {
    budget.set(member.rule.key, {
      count: 1,
      inputs: readEquationInputs(state, member, root),
    });
    state.computed.set(member.rule.source.slot, held);
    for (const target of member.targets) targets.add(target);
  }
  return {
    root: repairProjection(state, root, { targets }),
    facts: new Map(),
    exhausted: false,
  };
}
